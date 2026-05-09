import { expect, request, test, type APIRequestContext, type BrowserContext, type Page } from '@playwright/test';

import { uniquePhoneNumber, uniqueText } from './support/e2e-data';

interface AuthSession {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  user: {
    id: number;
    nickname: string;
    phoneNumber: string;
    role: string;
    createdAt: string;
  };
}

interface ExchangeRequestDetail {
  id: number;
}

interface ChatRoomOpenResponse {
  room: {
    id: number;
  };
  created: boolean;
}

interface ChatRoomListResponse {
  content: {
    id: number;
    unreadCount: number;
  }[];
}

interface ChatMessageListResponse {
  content: {
    id: number;
    content: string;
  }[];
}

interface ChatPageTestSnapshot {
  messageIds: number[];
  pendingClientMessageIds: string[];
  roomId: number | null;
  socketError: string | null;
  socketState: 'connecting' | 'connected' | 'disconnected';
  syncError: string | null;
  syncRunId: number;
  syncStatus: 'idle' | 'running' | 'success' | 'error';
}

const rawApiBaseURL = process.env.E2E_API_BASE_URL ?? 'http://localhost:8080/api';
const apiBaseURL = rawApiBaseURL.endsWith('/') ? rawApiBaseURL : `${rawApiBaseURL}/`;
const webBaseURL = process.env.E2E_WEB_BASE_URL ?? 'http://127.0.0.1:19006';
const sessionStorageKey = 'seat-exchange.session';

async function registerMember(api: APIRequestContext, nickname: string): Promise<AuthSession> {
  const response = await api.post('auth/register', {
    data: {
      phoneNumber: uniquePhoneNumber(),
      password: '1234',
      nickname: nickname.slice(0, 20),
    },
  });

  expect(response.status()).toBe(201);
  return response.json();
}

async function createExchangeRequest(api: APIRequestContext, owner: AuthSession, eventName = uniqueText('e2e-chat-concert')) {
  const response = await api.post('exchange-requests', {
    headers: {
      Authorization: `Bearer ${owner.accessToken}`,
    },
    multipart: {
      artistName: 'E2E Artist',
      desiredRow: 'B',
      desiredSection: '2층',
      eventDateTime: '2026-04-30T19:30:00',
      eventName,
      seatNumber: '12',
      seatRow: 'A',
      venueSection: '1층',
    },
  });

  expect(response.status()).toBe(201);
  return response.json() as Promise<ExchangeRequestDetail>;
}

async function openChatRoom(api: APIRequestContext, guest: AuthSession, exchangeRequestId: number, expectedStatus = 201) {
  const response = await api.post(`exchange-requests/${exchangeRequestId}/chat-room`, {
    headers: {
      Authorization: `Bearer ${guest.accessToken}`,
    },
  });

  expect(response.status()).toBe(expectedStatus);
  return response.json() as Promise<ChatRoomOpenResponse>;
}

async function listRooms(api: APIRequestContext, session: AuthSession) {
  const response = await api.get('chat-rooms', {
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
    },
  });

  expect(response.status()).toBe(200);
  return response.json() as Promise<ChatRoomListResponse>;
}

async function listMessages(api: APIRequestContext, session: AuthSession, roomId: number) {
  const response = await api.get(`chat-rooms/${roomId}/messages`, {
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
    },
  });

  expect(response.status()).toBe(200);
  return response.json() as Promise<ChatMessageListResponse>;
}

async function authenticatedContext(browserContextFactory: () => Promise<BrowserContext>, session: AuthSession) {
  const context = await browserContextFactory();
  await context.addInitScript(({ key, value }) => {
    window.localStorage.setItem(key, value);
  }, {
    key: sessionStorageKey,
    value: JSON.stringify(session),
  });
  return context;
}

async function openChatPage(page: Page, roomId: number) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text());
    }
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto(`${webBaseURL}/chat-rooms/${roomId}`);
  await expect(page.getByPlaceholder('메시지를 입력하세요')).toBeEnabled({ timeout: 15_000 });

  return {
    consoleErrors,
    pageErrors,
  };
}

async function sendMessage(page: Page, content: string) {
  const input = page.getByPlaceholder('메시지를 입력하세요');

  await input.fill(content);
  await page.getByTestId('chat-send-button').click();
}

async function getChatPageTestSnapshot(page: Page): Promise<ChatPageTestSnapshot> {
  return page.evaluate(() => {
    const controller = Reflect.get(window, '__seatExchangeChatTest') as {
      getSnapshot?: () => ChatPageTestSnapshot;
    } | undefined;

    if (!controller?.getSnapshot) {
      throw new Error('chat test hook is not available');
    }

    return controller.getSnapshot();
  });
}

async function pauseChatSocket(page: Page) {
  await page.evaluate(async () => {
    const controller = Reflect.get(window, '__seatExchangeChatTest') as {
      pauseSocket?: () => void;
      waitForSocketState?: (state: 'connected' | 'connecting' | 'disconnected', timeoutMs?: number) => Promise<unknown>;
    } | undefined;

    if (!controller?.pauseSocket || !controller.waitForSocketState) {
      throw new Error('chat test hook is not available');
    }

    controller.pauseSocket();
    await controller.waitForSocketState('disconnected', 10_000);
  });
}

async function resumeChatSocketAndWaitForSync(page: Page, previousSyncRunId: number) {
  await page.evaluate(async (syncRunId) => {
    const controller = Reflect.get(window, '__seatExchangeChatTest') as {
      resumeSocket?: () => void;
      waitForNextSync?: (previousRunId: number, timeoutMs?: number) => Promise<ChatPageTestSnapshot>;
      waitForSocketState?: (state: 'connected' | 'connecting' | 'disconnected', timeoutMs?: number) => Promise<unknown>;
    } | undefined;

    if (!controller?.resumeSocket || !controller.waitForNextSync || !controller.waitForSocketState) {
      throw new Error('chat test hook is not available');
    }

    controller.resumeSocket();
    await controller.waitForSocketState('connected', 15_000);
    const snapshot = await controller.waitForNextSync(syncRunId, 15_000);
    if (snapshot.syncStatus !== 'success') {
      throw new Error(snapshot.syncError ?? `chat sync failed with status ${snapshot.syncStatus}`);
    }
  }, previousSyncRunId);
}

async function failNextChatSend(page: Page) {
  await page.evaluate(() => {
    const controller = Reflect.get(window, '__seatExchangeChatTest') as {
      failNextSend?: () => void;
    } | undefined;

    if (!controller?.failNextSend) {
      throw new Error('chat test hook is not available');
    }

    controller.failNextSend();
  });
}

async function expectRoomUnread(api: APIRequestContext, session: AuthSession, roomId: number, unreadCount: number) {
  await expect.poll(async () => {
    const rooms = await listRooms(api, session);
    return rooms.content.find((room) => room.id === roomId)?.unreadCount ?? 0;
  }, {
    timeout: 10_000,
  }).toBe(unreadCount);
}

test('chat room lifecycle, guards, and room reuse are valid', async ({ browser }) => {
  test.setTimeout(90_000);

  const api = await request.newContext({
    baseURL: apiBaseURL,
    extraHTTPHeaders: {
      Accept: 'application/json',
    },
  });

  try {
    const owner = await registerMember(api, `e2e-chat-owner-${Date.now()}`);
    const guest = await registerMember(api, `e2e-chat-guest-${Date.now()}`);
    const intruder = await registerMember(api, `e2e-chat-intruder-${Date.now()}`);
    const eventName = uniqueText('e2e-chat-concert');
    const exchangeRequest = await createExchangeRequest(api, owner, eventName);
    const chatRoom = await openChatRoom(api, guest, exchangeRequest.id);
    const reusedRoom = await openChatRoom(api, guest, exchangeRequest.id, 200);
    expect(reusedRoom.room.id).toBe(chatRoom.room.id);
    expect(reusedRoom.created).toBe(false);

    const ownerContext = await authenticatedContext(() => browser.newContext(), owner);
    const guestContext = await authenticatedContext(() => browser.newContext(), guest);
    const intruderContext = await authenticatedContext(() => browser.newContext(), intruder);

    try {
      const ownerPage = await ownerContext.newPage();
      await ownerPage.goto(`${webBaseURL}/chat-rooms`);
      await expect(ownerPage.getByText(eventName).first()).toBeVisible({ timeout: 15_000 });
      await ownerPage.goto(`${webBaseURL}/chat-rooms/${chatRoom.room.id}`);
      await expect(ownerPage.getByText('아직 대화가 없습니다.')).toBeVisible({ timeout: 15_000 });
      await expect(ownerPage.getByPlaceholder('메시지를 입력하세요')).toBeEnabled();

      const guestPage = await guestContext.newPage();
      await guestPage.goto(`${webBaseURL}/chat-rooms/${chatRoom.room.id}`);
      await expect(guestPage.getByPlaceholder('메시지를 입력하세요')).toBeEnabled({ timeout: 15_000 });

      const intruderPage = await intruderContext.newPage();
      await intruderPage.goto(`${webBaseURL}/chat-rooms/${chatRoom.room.id}`);
      await expect(intruderPage.getByText('접근할 수 없는 채팅방입니다.')).toBeVisible({ timeout: 15_000 });
      await intruderPage.goto(`${webBaseURL}/chat-rooms/999999999`);
      await expect(intruderPage.getByText('채팅방을 찾을 수 없습니다.')).toBeVisible({ timeout: 15_000 });
    } finally {
      await Promise.allSettled([
        ownerContext.close(),
        guestContext.close(),
        intruderContext.close(),
      ]);
    }
  } finally {
    await api.dispose();
  }
});

test('two browser sessions exchange chat messages in the same room', async ({ browser }) => {
  test.setTimeout(60_000);

  const api = await request.newContext({
    baseURL: apiBaseURL,
    extraHTTPHeaders: {
      Accept: 'application/json',
    },
  });

  try {
    const owner = await registerMember(api, `e2e-chat-owner-${Date.now()}`);
    const guest = await registerMember(api, `e2e-chat-guest-${Date.now()}`);
    const exchangeRequest = await createExchangeRequest(api, owner);
    const chatRoom = await openChatRoom(api, guest, exchangeRequest.id);

    const ownerContext = await authenticatedContext(() => browser.newContext(), owner);
    const guestContext = await authenticatedContext(() => browser.newContext(), guest);

    try {
      const ownerPage = await ownerContext.newPage();
      const guestPage = await guestContext.newPage();
      const ownerDiagnostics = await openChatPage(ownerPage, chatRoom.room.id);
      const guestDiagnostics = await openChatPage(guestPage, chatRoom.room.id);

      const guestMessage = `guest to owner ${Date.now()}`;
      await sendMessage(guestPage, guestMessage);
      await expect(guestPage.getByText(guestMessage)).toBeVisible({ timeout: 10_000 });
      await expect(ownerPage.getByText(guestMessage)).toBeVisible({ timeout: 10_000 });

      const ownerMessage = `owner to guest ${Date.now()}`;
      await sendMessage(ownerPage, ownerMessage);
      await expect(ownerPage.getByText(ownerMessage)).toBeVisible({ timeout: 10_000 });
      await expect(guestPage.getByText(ownerMessage)).toBeVisible({ timeout: 10_000 });

      await ownerPage.reload();
      await expect(ownerPage.getByText(guestMessage)).toBeVisible({ timeout: 15_000 });
      await expect(ownerPage.getByText(ownerMessage)).toBeVisible({ timeout: 15_000 });

      expect([
        ...ownerDiagnostics.pageErrors,
        ...guestDiagnostics.pageErrors,
      ]).toEqual([]);
      expect([
        ...ownerDiagnostics.consoleErrors,
        ...guestDiagnostics.consoleErrors,
      ]).toEqual([]);
    } finally {
      await Promise.allSettled([
        ownerContext.close(),
        guestContext.close(),
      ]);
    }
  } finally {
    await api.dispose();
  }
});

test('chat validation, XSS text rendering, unread reset, and older paging work', async ({ browser }) => {
  test.setTimeout(180_000);

  const api = await request.newContext({
    baseURL: apiBaseURL,
    extraHTTPHeaders: {
      Accept: 'application/json',
    },
  });

  try {
    const owner = await registerMember(api, `e2e-chat-owner-${Date.now()}`);
    const guest = await registerMember(api, `e2e-chat-guest-${Date.now()}`);
    const exchangeRequest = await createExchangeRequest(api, owner);
    const chatRoom = await openChatRoom(api, guest, exchangeRequest.id);
    const ownerContext = await authenticatedContext(() => browser.newContext(), owner);
    const guestContext = await authenticatedContext(() => browser.newContext(), guest);

    try {
      const guestPage = await guestContext.newPage();
      await openChatPage(guestPage, chatRoom.room.id);

      const beforeBlank = await listMessages(api, guest, chatRoom.room.id);
      await guestPage.getByPlaceholder('메시지를 입력하세요').fill('     ');
      await expect.poll(async () => {
        const afterBlank = await listMessages(api, guest, chatRoom.room.id);
        return afterBlank.content.length;
      }, {
        timeout: 2_000,
      }).toBe(beforeBlank.content.length);

      const xssMessage = `<script>window.__podoChatXss = true</script> 특수문자 😊\n줄바꿈`;
      await sendMessage(guestPage, xssMessage);
      await expect(guestPage.getByText(/window\.__podoChatXss = true/)).toBeVisible({ timeout: 10_000 });
      await expect.poll(async () => guestPage.evaluate(() => Reflect.get(window, '__podoChatXss'))).toBeUndefined();
      await expectRoomUnread(api, owner, chatRoom.room.id, 1);

      const ownerPage = await ownerContext.newPage();
      await openChatPage(ownerPage, chatRoom.room.id);
      await expect(ownerPage.getByText(/window\.__podoChatXss = true/)).toBeVisible({ timeout: 10_000 });
      await expectRoomUnread(api, owner, chatRoom.room.id, 0);

      const firstBulkMessage = `bulk older ${Date.now()} 0`;
      for (let index = 0; index < 55; index += 1) {
        const content = index === 0 ? firstBulkMessage : `bulk newer ${Date.now()} ${index}`;
        await sendMessage(guestPage, content);
        await expect(guestPage.getByText(content)).toBeVisible({ timeout: 10_000 });
      }

      await ownerPage.reload();
      await expect(ownerPage.getByText('이전 메시지 더 보기')).toBeVisible({ timeout: 15_000 });
      await ownerPage.getByText('이전 메시지 더 보기').click();
      await expect(ownerPage.getByText(firstBulkMessage)).toBeVisible({ timeout: 15_000 });
    } finally {
      await Promise.allSettled([
        ownerContext.close(),
        guestContext.close(),
      ]);
    }
  } finally {
    await api.dispose();
  }
});

test('chat reconnect synchronizes missed messages after network recovery', async ({ browser }) => {
  test.setTimeout(90_000);

  const api = await request.newContext({
    baseURL: apiBaseURL,
    extraHTTPHeaders: {
      Accept: 'application/json',
    },
  });

  try {
    const owner = await registerMember(api, `e2e-chat-owner-${Date.now()}`);
    const guest = await registerMember(api, `e2e-chat-guest-${Date.now()}`);
    const exchangeRequest = await createExchangeRequest(api, owner);
    const chatRoom = await openChatRoom(api, guest, exchangeRequest.id);

    const ownerContext = await authenticatedContext(() => browser.newContext(), owner);
    const guestContext = await authenticatedContext(() => browser.newContext(), guest);

    try {
      const ownerPage = await ownerContext.newPage();
      const guestPage = await guestContext.newPage();
      await openChatPage(ownerPage, chatRoom.room.id);
      await openChatPage(guestPage, chatRoom.room.id);

      const beforeReconnectSnapshot = await getChatPageTestSnapshot(ownerPage);
      await pauseChatSocket(ownerPage);
      await expect(ownerPage.getByText(/실시간 연결|재연결|전송 확인/)).toBeVisible({ timeout: 15_000 });

      const missedMessage = `missed while offline ${Date.now()}`;
      await sendMessage(guestPage, missedMessage);
      await expect(guestPage.getByText(missedMessage)).toBeVisible({ timeout: 10_000 });
      await expect(ownerPage.getByText(missedMessage)).toHaveCount(0);

      await resumeChatSocketAndWaitForSync(ownerPage, beforeReconnectSnapshot.syncRunId);
      await expect(ownerPage.getByText(missedMessage)).toBeVisible({ timeout: 20_000 });
    } finally {
      await Promise.allSettled([
        ownerContext.close(),
        guestContext.close(),
      ]);
    }
  } finally {
    await api.dispose();
  }
});

test('chat send failure preserves the message and retry sends it once', async ({ browser }) => {
  test.setTimeout(90_000);

  const api = await request.newContext({
    baseURL: apiBaseURL,
    extraHTTPHeaders: {
      Accept: 'application/json',
    },
  });

  try {
    const owner = await registerMember(api, `e2e-chat-owner-${Date.now()}`);
    const guest = await registerMember(api, `e2e-chat-guest-${Date.now()}`);
    const exchangeRequest = await createExchangeRequest(api, owner);
    const chatRoom = await openChatRoom(api, guest, exchangeRequest.id);

    const guestContext = await authenticatedContext(() => browser.newContext(), guest);

    try {
      const guestPage = await guestContext.newPage();
      await openChatPage(guestPage, chatRoom.room.id);

      const retryMessage = `retry after failure ${Date.now()}`;
      await failNextChatSend(guestPage);
      await sendMessage(guestPage, retryMessage);
      await expect(guestPage.getByText('전송 실패')).toBeVisible({ timeout: 10_000 });
      await expect(guestPage.getByText('전송에 실패했습니다. 내용을 보존했고 다시 보낼 수 있습니다.')).toBeVisible();

      const beforeRetry = await listMessages(api, guest, chatRoom.room.id);
      expect(beforeRetry.content.some((message) => message.content === retryMessage)).toBe(false);

      await guestPage.getByText('재전송').click();
      await expect(guestPage.getByText(retryMessage)).toBeVisible({ timeout: 10_000 });

      await expect.poll(async () => {
        const messages = await listMessages(api, guest, chatRoom.room.id);
        return messages.content.filter((message) => message.content === retryMessage).length;
      }, {
        timeout: 10_000,
      }).toBe(1);
    } finally {
      await guestContext.close();
    }
  } finally {
    await api.dispose();
  }
});

test('chat room status changes are pushed to both participants in realtime', async ({ browser }) => {
  test.setTimeout(60_000);

  const api = await request.newContext({
    baseURL: apiBaseURL,
    extraHTTPHeaders: {
      Accept: 'application/json',
    },
  });

  try {
    const owner = await registerMember(api, `e2e-chat-owner-${Date.now()}`);
    const guest = await registerMember(api, `e2e-chat-guest-${Date.now()}`);
    const exchangeRequest = await createExchangeRequest(api, owner);
    const chatRoom = await openChatRoom(api, guest, exchangeRequest.id);

    const ownerContext = await authenticatedContext(() => browser.newContext(), owner);
    const guestContext = await authenticatedContext(() => browser.newContext(), guest);

    try {
      const ownerPage = await ownerContext.newPage();
      const guestPage = await guestContext.newPage();
      await openChatPage(ownerPage, chatRoom.room.id);
      await openChatPage(guestPage, chatRoom.room.id);

      await Promise.all([
        ownerPage.waitForResponse((response) =>
          response.url().includes(`/chat-rooms/${chatRoom.room.id}/close`) && response.request().method() === 'POST',
        ),
        ownerPage.getByText('협의 종료').click(),
      ]);

      await expect(ownerPage.getByText(/채팅방이 종료/)).toBeVisible({ timeout: 10_000 });
      await expect(guestPage.getByText(/채팅방이 종료/)).toBeVisible({ timeout: 10_000 });
      await expect(ownerPage.getByPlaceholder('읽기 전용 채팅방입니다')).toBeVisible();
      await expect(guestPage.getByPlaceholder('읽기 전용 채팅방입니다')).toBeVisible();
      await expect(ownerPage.getByTestId('chat-send-button')).toBeDisabled();
      await expect(guestPage.getByTestId('chat-send-button')).toBeDisabled();
    } finally {
      await Promise.allSettled([
        ownerContext.close(),
        guestContext.close(),
      ]);
    }
  } finally {
    await api.dispose();
  }
});
