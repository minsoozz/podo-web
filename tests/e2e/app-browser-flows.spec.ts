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
}

interface ConcertEventListResponse {
  content: {
    id: number;
    eventName: string;
  }[];
}

interface ExchangeRequestListResponse {
  content: {
    chatSummary?: {
      chatRoomCount: number;
      latestChatRoomId?: number | null;
      latestChatUpdatedAt?: string | null;
    } | null;
    id: number;
    eventName: string;
    status: string;
  }[];
}

const rawApiBaseURL = process.env.E2E_API_BASE_URL ?? 'http://localhost:8080/api';
const apiBaseURL = rawApiBaseURL.endsWith('/') ? rawApiBaseURL : `${rawApiBaseURL}/`;
const webBaseURL = process.env.E2E_WEB_BASE_URL ?? 'http://127.0.0.1:19006';
const adminPhoneNumber = process.env.E2E_ADMIN_PHONE_NUMBER ?? '01012341234';
const adminPassword = process.env.E2E_ADMIN_PASSWORD ?? '1234';
const sessionStorageKey = 'seat-exchange.session';

async function login(api: APIRequestContext, phoneNumber: string, password = '1234'): Promise<AuthSession> {
  const response = await api.post('auth/login', {
    data: {
      password,
      phoneNumber,
    },
  });

  expect(response.status()).toBe(200);
  return response.json();
}

async function registerMember(api: APIRequestContext, nickname: string): Promise<AuthSession> {
  const response = await api.post('auth/register', {
    data: {
      nickname: nickname.slice(0, 20),
      password: '1234',
      phoneNumber: uniquePhoneNumber(),
    },
  });

  expect(response.status()).toBe(201);
  return response.json();
}

async function getMyExchangeRequests(api: APIRequestContext, session: AuthSession) {
  return api.get('exchange-requests/mine?page=0&size=20&sort=latest', {
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
    },
  });
}

async function createExchangeRequest(api: APIRequestContext, owner: AuthSession, eventName: string) {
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

async function openChatRoom(api: APIRequestContext, guest: AuthSession, exchangeRequestId: number) {
  const response = await api.post(`exchange-requests/${exchangeRequestId}/chat-room`, {
    headers: {
      Authorization: `Bearer ${guest.accessToken}`,
    },
  });

  expect(response.status()).toBe(201);
  return response.json() as Promise<ChatRoomOpenResponse>;
}

async function createPublishedConcertEvent(api: APIRequestContext, admin: AuthSession, eventName: string) {
  const response = await api.post('admin/concert-events', {
    headers: {
      Authorization: `Bearer ${admin.accessToken}`,
    },
    data: {
      artistName: 'E2E Calendar Artist',
      bookingUrl: 'https://booking.example.com/e2e',
      description: 'E2E public concert detail description',
      eventDateTime: '2026-04-22T19:30:00',
      eventName,
      posterImageUrl: null,
      reservationOpenAt: null,
      sourceLink: 'https://source.example.com/e2e',
      status: 'SCHEDULED',
      timezone: 'Asia/Seoul',
      venueName: 'E2E Calendar Hall',
      visibility: 'PUBLISHED',
    },
  });

  expect(response.status()).toBe(201);
  return response.json();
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

async function sendChatMessage(page: Page, content: string) {
  const input = page.getByPlaceholder('메시지를 입력하세요');

  await input.fill(content);
  const box = await input.boundingBox();

  if (!box) {
    throw new Error('Chat message input is not visible.');
  }

  await page.mouse.click(box.x + box.width + 28, box.y + box.height / 2);
}

async function clickText(page: Page, text: string | RegExp, index = 0) {
  await page.getByText(text).nth(index).click();
}

async function clickExactText(page: Page, text: string, index = 0) {
  await page.getByText(text, { exact: true }).nth(index).click();
}

async function clickLastExactText(page: Page, text: string) {
  await page.getByText(text, { exact: true }).last().click();
}

async function closeAuthScreen(page: Page) {
  await page.locator('[data-testid="auth-close-button"]:visible').first().click();
}

test.describe('browser app flows', () => {
  test('register validates required agreement and phone number before creating a member session', async ({ page }) => {
    const phoneNumber = uniquePhoneNumber();
    const nickname = uniqueText('reg', 20);

    await page.goto(`${webBaseURL}/auth/register`);
    await expect(page.getByText('회원가입')).toBeVisible();

    await clickExactText(page, '가입하기');
    await expect(page.getByText('이용약관과 개인정보 처리방침에 동의해 주세요.')).toBeVisible();
    await expect(page).toHaveURL(/\/auth\/register/);

    await page.getByLabel('약관 동의').click();
    await clickExactText(page, '가입하기');
    await expect(page.getByText('휴대폰 번호 형식이 올바르지 않습니다. (10~15자리 숫자)')).toBeVisible();

    await page.getByPlaceholder('닉네임').fill(nickname);
    await page.getByPlaceholder('비밀번호').fill('1234');
    await page.getByPlaceholder('010-0000-0000').fill('010-abc');
    await clickExactText(page, '가입하기');
    await expect(page.getByText('휴대폰 번호 형식이 올바르지 않습니다. (10~15자리 숫자)')).toBeVisible();

    await page.getByPlaceholder('010-0000-0000').fill(phoneNumber);
    await clickExactText(page, '가입하기');
    await expect(page.getByText('최근 교환글', { exact: true })).toBeVisible({ timeout: 15_000 });
    await page.goto(`${webBaseURL}/(tabs)/more`);
    await expect(page.getByText(nickname)).toBeVisible();
  });

  test('login shows failure feedback and resumes the protected returnTo flow', async ({ browser }) => {
    const api = await request.newContext({
      baseURL: apiBaseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
      },
    });

    try {
      const member = await registerMember(api, uniqueText('e2e-login'));
      const context = await browser.newContext();
      const page = await context.newPage();

      try {
        await page.goto(`${webBaseURL}/exchange-requests/new`);
        await expect(page.getByText('로그인 후 내 좌석 정보를 안전하게 등록할 수 있습니다.')).toBeVisible();
        await clickText(page, '로그인하고 등록 시작');
        await expect(page).toHaveURL(/\/auth\/login\?returnTo=/);

        await page.getByPlaceholder('휴대폰 번호').fill(member.user.phoneNumber);
        await page.getByPlaceholder('비밀번호').fill('wrong-password');
        await Promise.all([
          page.waitForResponse((response) => response.url().endsWith('/auth/login') && response.request().method() === 'POST'),
          page.getByRole('button', { name: '로그인' }).click(),
        ]);
        await expect(page.getByText(/로그인에 실패했습니다|로그인할 수 없습니다|로그인이 만료되었습니다/)).toBeVisible({ timeout: 10_000 });

        await page.getByPlaceholder('휴대폰 번호').fill(member.user.phoneNumber);
        await page.getByPlaceholder('비밀번호').fill('1234');
        await page.getByRole('button', { name: '로그인' }).click();
        await expect(page.getByPlaceholder('공연명').last()).toBeVisible({ timeout: 15_000 });
      } finally {
        await context.close();
      }
    } finally {
      await api.dispose();
    }
  });

  test('guest can browse public exchange and concert surfaces', async ({ browser }) => {
    const api = await request.newContext({
      baseURL: apiBaseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
      },
    });

    try {
      const admin = await login(api, adminPhoneNumber, adminPassword);
      const eventName = uniqueText('e2e-public-concert');
      const concertEvent = await createPublishedConcertEvent(api, admin, eventName);
      const owner = await registerMember(api, uniqueText('e2e-public-owner'));
      const exchangeEventName = uniqueText('e2e-public-exchange');
      const exchangeRequest = await createExchangeRequest(api, owner, exchangeEventName);
      const context = await browser.newContext();
      const page = await context.newPage();

      try {
        await page.goto(`${webBaseURL}/`);
        await expect(page.getByText('최근 교환글', { exact: true })).toBeVisible();
        await page.getByTestId('bottom-nav-explore').click();
        await expect(page.getByTestId('explore-search-input')).toBeVisible();
        await page.goto(`${webBaseURL}/exchange-requests/${exchangeRequest.id}`);
        await expect(page.getByText('교환글', { exact: true })).toBeVisible();
        await expect(page.getByText(exchangeEventName)).toBeVisible();
        await expect(page.getByRole('button', { name: '로그인 후 채팅' })).toBeVisible();
        await page.getByLabel('로그인 후 관심 목록에 추가').click();
        await expect(page).toHaveURL(/\/auth\/login\?returnTo=/);

        await page.goto(`${webBaseURL}/(tabs)/calendar`);
        await expect(page.getByText('공연 일정')).toBeVisible();

        await page.goto(`${webBaseURL}/notifications`);
        await expect(page.getByText('로그인 후 내 교환 활동을 확인할 수 있습니다.')).toBeVisible();
        await clickExactText(page, '로그인하고 알림 보기');
        await expect(page).toHaveURL(/\/auth\/login\?returnTo=/);

        await page.goto(`${webBaseURL}/concert-events/${concertEvent.id}`);
        await expect(page.getByText(eventName)).toBeVisible();
        await expect(page.getByText('공연 소개')).toBeVisible();
        await expect(page.getByText('예매 페이지 열기')).toBeVisible();

        await page.goto(`${webBaseURL}/support`);
        await expect(page.getByText('이용약관')).toBeVisible();
        await clickExactText(page, '이용약관');
        await expect(page.getByText('서비스 목적')).toBeVisible();
        await page.goto(`${webBaseURL}/support`);
        await clickExactText(page, '운영정책');
        await expect(page).toHaveURL(/\/operations-policy\?from=/);
        await expect(page.getByText('안전한 교환 원칙')).toBeVisible();
        await page.locator('[data-testid="screen-back-button"]:visible').first().click();
        await expect(page).toHaveURL(/\/support$/);
        await page.goto(`${webBaseURL}/privacy`);
        await expect(page.getByText('수집하는 정보')).toBeVisible();
      } finally {
        await context.close();
      }
    } finally {
      await api.dispose();
    }
  });

  test('member can register, create an exchange request, wishlist, and open protected areas', async ({ browser }) => {
    test.setTimeout(60_000);

    const api = await request.newContext({
      baseURL: apiBaseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
      },
    });

    try {
      const owner = await registerMember(api, uniqueText('e2e-owner'));
      const targetEventName = uniqueText('e2e-wishlist-target');
      const targetExchangeRequest = await createExchangeRequest(api, owner, targetEventName);
      const context = await browser.newContext();
      const page = await context.newPage();
      const phoneNumber = uniquePhoneNumber();
      const nickname = uniqueText('ui', 20);
      const createdEventName = uniqueText('e2e-ui-exchange');

      try {
        await page.goto(`${webBaseURL}/auth/register`);
        await page.getByPlaceholder('닉네임').fill(nickname);
        await page.getByPlaceholder('비밀번호').fill('1234');
        await page.getByPlaceholder('010-0000-0000').fill(phoneNumber);
        await page.getByLabel('약관 동의').click();
        await clickExactText(page, '가입하기');
        await expect(page.getByText('최근 교환글', { exact: true })).toBeVisible({ timeout: 15_000 });

        await page.goto(`${webBaseURL}/exchange-requests/new`);
        await expect(page.getByText('STEP 1/3')).toBeVisible();
        await page.getByLabel('공연명').fill('');
        await clickExactText(page, '다음');
        await expect(page.getByText('공연명과 공연 일시를 입력해 주세요.')).toBeVisible();
        await page.getByLabel('공연명').fill(createdEventName);
        await page.getByLabel('아티스트명').fill('E2E UI Artist');
        await clickExactText(page, '다음');
        await expect(page.getByText('STEP 2/3')).toBeVisible();
        await page.getByLabel('보유 좌석 구역').fill('VIP');
        await page.getByLabel('보유 좌석 열').fill('1');
        await page.getByLabel('보유 좌석 번호').fill('10');
        await clickExactText(page, '다음');
        await expect(page.getByText('STEP 3/3')).toBeVisible();
        await page.getByLabel('희망 구역').fill('R');
        await page.getByLabel('희망 열').fill('2');
        await clickExactText(page, '교환 등록하기');
        await expect(page.getByText(createdEventName)).toBeVisible({ timeout: 15_000 });
        await expect(page.getByText('내 게시글')).toBeVisible();

        const memberSession = await login(api, phoneNumber);
        const myExchangeResponse = await getMyExchangeRequests(api, memberSession);

        await page.goto(`${webBaseURL}/exchange-requests/${targetExchangeRequest.id}`);
        await expect(page.getByText(targetEventName)).toBeVisible();
        const [wishlistCreateResponse] = await Promise.all([
          page.waitForResponse((response) => response.url().includes('/exchange-request-wishlists') && response.request().method() === 'POST'),
          page.getByLabel('관심 목록에 추가').click(),
        ]);
        expect(wishlistCreateResponse.status()).toBe(201);
        await expect(page.getByText('위시리스트에 추가했습니다.')).toBeVisible({ timeout: 10_000 });
        await page.goto(`${webBaseURL}/exchange-wishlist`);
        await expect(page.getByText('위시리스트', { exact: true })).toBeVisible();
        await expect(page.getByText(targetEventName)).toBeVisible();
        await expect(page.getByLabel('관심 목록에서 제거')).toBeVisible();
        await page.getByLabel('관심 목록에서 제거').click();
        await expect(page.getByText('아직 추가한 교환글이 없습니다.')).toBeVisible({ timeout: 10_000 });

        await page.goto(`${webBaseURL}/notifications`);
        await expect(page.getByText('빠른 이동')).toBeVisible();
        await expect(page.getByText('내 교환 내역 보기')).toBeVisible();

        await page.goto(`${webBaseURL}/my-exchanges`);
        await expect(page.getByText('내 교환 내역')).toBeVisible();
        expect(myExchangeResponse.status()).toBe(200);
        const myExchangeList = await myExchangeResponse.json() as ExchangeRequestListResponse;
        expect(myExchangeList.content.some((item) => item.eventName === createdEventName && item.status === 'OPEN')).toBeTruthy();
        await expect(page.getByText(createdEventName)).toBeVisible();
        await expect(page.getByRole('button', { name: '교환글 취소' })).toBeVisible();
        const [cancelResponse] = await Promise.all([
          page.waitForResponse((response) => response.url().includes('/exchange-requests/') && response.url().includes('/cancel') && response.request().method() === 'POST'),
          page.getByRole('button', { name: '교환글 취소' }).click(),
        ]);
        expect(cancelResponse.status()).toBe(200);
        await expect(page.getByRole('button', { name: '취소됨' })).toBeVisible();

        await page.goto(`${webBaseURL}/(tabs)/more`);
        await expect(page.getByText(nickname)).toBeVisible();
        await expect(page.getByText('채팅').first()).toBeVisible();
        await clickExactText(page, '계정 설정');
        await expect(page.getByText('현재 계정')).toBeVisible();
        const updatedNickname = uniqueText('nick', 20);
        await page.getByRole('textbox', { name: '닉네임' }).fill(updatedNickname);
        const [profileResponse] = await Promise.all([
          page.waitForResponse((response) => response.url().endsWith('/auth/me') && response.request().method() === 'PATCH'),
          page.getByRole('button', { name: '닉네임 저장' }).click(),
        ]);
        expect(profileResponse.status()).toBe(200);
        await expect(page.getByText('닉네임을 저장했습니다.')).toBeVisible();
        await page.goto(`${webBaseURL}/(tabs)/more`);
        await expect(page.getByText(updatedNickname)).toBeVisible();
        await clickExactText(page, '로그아웃');
        await expect(page.getByText('최근 교환글', { exact: true })).toBeVisible();
      } finally {
        await context.close();
      }
    } finally {
      await api.dispose();
    }
  });

  test('my exchanges and account settings keep protected auth fallback and nickname validation states stable', async ({ browser }) => {
    const api = await request.newContext({
      baseURL: apiBaseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
      },
    });

    try {
      const member = await registerMember(api, uniqueText('e2e-account-member'));
      const context = await browser.newContext({
        viewport: {
          width: 390,
          height: 844,
        },
      });
      const page = await context.newPage();

      try {
        await page.goto(`${webBaseURL}/my-exchanges`);
        await expect(page).toHaveURL(/\/auth\/login\?returnTo=/);
        await closeAuthScreen(page);
        await expect(page).toHaveURL(/\/more$/);

        await page.goto(`${webBaseURL}/auth/register?returnTo=${encodeURIComponent('/account-settings')}`);
        await expect(page).toHaveURL(/\/auth\/register\?returnTo=/);
        await closeAuthScreen(page);
        await expect(page).toHaveURL(/\/more$/);

        await page.goto(`${webBaseURL}/account-settings`);
        await expect(page).toHaveURL(/\/auth\/login\?returnTo=/);
        await page.getByPlaceholder('휴대폰 번호').fill(member.user.phoneNumber);
        await page.getByPlaceholder('비밀번호').fill('1234');
        await page.getByRole('button', { name: '로그인' }).click();
        await expect(page.getByText('현재 계정')).toBeVisible({ timeout: 15_000 });

        const saveButton = page.getByRole('button', { name: '닉네임 저장' });

        await page.getByRole('textbox', { name: '닉네임' }).fill('');
        await expect(page.getByText('닉네임을 입력해 주세요.')).toBeVisible();
        await expect(saveButton).toBeDisabled();

        await page.getByRole('textbox', { name: '닉네임' }).fill('   ');
        await expect(page.getByText('공백만으로는 닉네임을 저장할 수 없습니다.')).toBeVisible();
        await expect(saveButton).toBeDisabled();

        await page.getByRole('textbox', { name: '닉네임' }).fill('a');
        await expect(page.getByText('닉네임은 2~20자로 입력해 주세요.')).toBeVisible();
        await expect(saveButton).toBeDisabled();

        await page.getByRole('textbox', { name: '닉네임' }).fill('abcdefghijklmnopqrstu');
        await expect(page.getByText('닉네임은 2~20자로 입력해 주세요.')).toBeVisible();
        await expect(saveButton).toBeDisabled();

        const nextNickname = uniqueText('acct', 20);
        await page.getByRole('textbox', { name: '닉네임' }).fill(nextNickname);
        await expect(page.getByText('2~20자 닉네임을 사용할 수 있습니다.')).toBeVisible();
        const [profileResponse] = await Promise.all([
          page.waitForResponse((response) => response.url().endsWith('/auth/me') && response.request().method() === 'PATCH'),
          saveButton.click(),
        ]);
        expect(profileResponse.status()).toBe(200);
        await expect(page.getByText('닉네임을 저장했습니다.')).toBeVisible();

        await page.goto(`${webBaseURL}/more`);
        await expect(page.getByText(nextNickname)).toBeVisible();
      } finally {
        await context.close();
      }
    } finally {
      await api.dispose();
    }
  });

  test('owner and guest can open chat from browser flows and exchange realtime messages', async ({ browser }) => {
    test.setTimeout(60_000);

    const api = await request.newContext({
      baseURL: apiBaseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
      },
    });

    try {
      const owner = await registerMember(api, uniqueText('e2e-chat-owner'));
      const guest = await registerMember(api, uniqueText('e2e-chat-guest'));
      const eventName = uniqueText('e2e-browser-chat');
      const exchangeRequest = await createExchangeRequest(api, owner, eventName);

      const guestContext = await authenticatedContext(() => browser.newContext(), guest);
      const ownerContext = await authenticatedContext(() => browser.newContext(), owner);

      try {
        const guestPage = await guestContext.newPage();
        await guestPage.goto(`${webBaseURL}/exchange-requests/${exchangeRequest.id}`);
        await expect(guestPage.getByText(eventName)).toBeVisible();
        await clickText(guestPage, '채팅 열기');
        await expect(guestPage.getByPlaceholder('메시지를 입력하세요')).toBeEnabled({ timeout: 15_000 });
        const roomId = Number(new URL(guestPage.url()).pathname.split('/').pop());

        const ownerPage = await ownerContext.newPage();
        await ownerPage.goto(`${webBaseURL}/chat-rooms`);
        await expect(ownerPage.getByText(eventName)).toBeVisible({ timeout: 10_000 });
        await clickText(ownerPage, eventName);
        await expect(ownerPage.getByPlaceholder('메시지를 입력하세요')).toBeEnabled({ timeout: 15_000 });
        expect(Number(new URL(ownerPage.url()).pathname.split('/').pop())).toBe(roomId);

        const guestMessage = uniqueText('guest-browser-message');
        await sendChatMessage(guestPage, guestMessage);
        await expect(guestPage.getByText(guestMessage)).toBeVisible({ timeout: 10_000 });
        await expect(ownerPage.getByText(guestMessage)).toBeVisible({ timeout: 10_000 });

        const ownerMessage = uniqueText('owner-browser-message');
        await sendChatMessage(ownerPage, ownerMessage);
        await expect(ownerPage.getByText(ownerMessage)).toBeVisible({ timeout: 10_000 });
        await expect(guestPage.getByText(ownerMessage)).toBeVisible({ timeout: 10_000 });

        const myExchangeResponse = await getMyExchangeRequests(api, owner);
        expect(myExchangeResponse.status()).toBe(200);
        const myExchangeList = await myExchangeResponse.json() as ExchangeRequestListResponse;
        const ownerExchange = myExchangeList.content.find((item) => item.id === exchangeRequest.id);
        expect(ownerExchange?.chatSummary?.latestChatRoomId).toBe(roomId);

        await ownerPage.goto(`${webBaseURL}/my-exchanges`);
        await expect(ownerPage.getByText(eventName)).toBeVisible({ timeout: 10_000 });
        await expect(ownerPage.getByText('연결된 채팅 1개')).toBeVisible();
        await ownerPage.getByRole('button', { name: '최근 채팅 보기' }).click();
        await expect(ownerPage).toHaveURL(new RegExp(`/chat-rooms/${roomId}$`));
        await expect(ownerPage.getByText(ownerMessage)).toBeVisible({ timeout: 10_000 });

        await ownerPage.goto(`${webBaseURL}/my-exchanges`);
        await expect(ownerPage.getByText(eventName)).toBeVisible({ timeout: 10_000 });
        const [matchResponse] = await Promise.all([
          ownerPage.waitForResponse((response) => response.url().includes(`/exchange-requests/${exchangeRequest.id}/match`) && response.request().method() === 'POST'),
          ownerPage.getByRole('button', { name: '교환 완료' }).click(),
        ]);
        expect(matchResponse.status()).toBe(200);
        await expect(ownerPage.getByRole('button', { name: '매칭 완료' }).first()).toBeVisible({ timeout: 10_000 });
        await expect(guestPage.getByPlaceholder('읽기 전용 채팅방입니다')).toBeVisible({ timeout: 10_000 });
      } finally {
        await Promise.allSettled([
          guestContext.close(),
          ownerContext.close(),
        ]);
      }
    } finally {
      await api.dispose();
    }
  });

  test('admin can create a concert event and see it in admin and public flows', async ({ browser }) => {
    test.setTimeout(60_000);

    const api = await request.newContext({
      baseURL: apiBaseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
      },
    });

    try {
      const admin = await login(api, adminPhoneNumber, adminPassword);
      expect(admin.user.role).toBe('ADMIN');

      const context = await authenticatedContext(() => browser.newContext(), admin);
      const page = await context.newPage();
      const eventName = uniqueText('e2e-admin-concert');

      try {
        await page.goto(`${webBaseURL}/admin/concert-events/new`);
        await clickLastExactText(page, '콘서트 등록');
        await expect(page.getByText('저장 실패')).toBeVisible({ timeout: 10_000 });

        await page.getByPlaceholder('예: IU', { exact: true }).fill('E2E Admin Artist');
        await page.getByPlaceholder('예: IU Encore Concert').fill(eventName);
        await page.getByPlaceholder('예: KSPO DOME').fill('E2E Admin Hall');
        await page.getByPlaceholder('2026-04-01T19:30:00').fill('2026-04-22T19:30:00');
        await page.getByPlaceholder('Asia/Seoul').fill('Asia/Seoul');
        await page.getByPlaceholder('공연 안내를 입력하세요').fill('E2E admin created concert description');
        await clickExactText(page, '공개');
        await clickLastExactText(page, '콘서트 등록');
        await expect(page.getByText('콘서트 상세', { exact: true })).toBeVisible({ timeout: 15_000 });
        await expect(page.getByText(eventName)).toBeVisible();

        await page.goto(`${webBaseURL}/admin/concert-events`);
        await page.getByPlaceholder('공연명 검색').fill(eventName);
        await clickExactText(page, '예정');
        await clickExactText(page, '공개');
        await clickExactText(page, '검색');
        await expect(page.getByText(eventName).first()).toBeVisible({ timeout: 10_000 });

        const listResponse = await api.get(`admin/concert-events?eventName=${encodeURIComponent(eventName)}`, {
          headers: {
            Authorization: `Bearer ${admin.accessToken}`,
          },
        });
        expect(listResponse.status()).toBe(200);
        const list = await listResponse.json() as ConcertEventListResponse;
        const created = list.content.find((event) => event.eventName === eventName);
        expect(created).toBeTruthy();

        await page.goto(`${webBaseURL}/concert-events/${created?.id}`);
        await expect(page.getByText(eventName)).toBeVisible();
        await expect(page.getByText('공연 소개')).toBeVisible();
      } finally {
        await context.close();
      }
    } finally {
      await api.dispose();
    }
  });

  test('admin can resolve a support ticket from the operations page', async ({ browser }) => {
    test.setTimeout(45_000);

    const api = await request.newContext({
      baseURL: apiBaseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
      },
    });

    try {
      const admin = await login(api, adminPhoneNumber, adminPassword);
      expect(admin.user.role).toBe('ADMIN');

      const supportMessage = uniqueText('e2e-support-ticket');
      const supportCreateResponse = await api.post('support/tickets', {
        data: {
          category: 'OTHER',
          contactPhone: uniquePhoneNumber(),
          message: supportMessage,
        },
      });
      expect(supportCreateResponse.status()).toBe(201);

      const context = await authenticatedContext(() => browser.newContext(), admin);
      const page = await context.newPage();

      try {
        await page.goto(`${webBaseURL}/admin/support-tickets`);
        await expect(page.getByText(supportMessage)).toBeVisible({ timeout: 10_000 });
        const [resolveResponse] = await Promise.all([
          page.waitForResponse((response) => response.url().includes('/admin/support/tickets/') && response.url().includes('/resolve') && response.request().method() === 'PATCH'),
          page.getByRole('button', { name: '처리 완료' }).nth(1).click(),
        ]);
        expect(resolveResponse.status()).toBe(200);
        await expect(page.getByRole('button', { name: '완료됨' })).toBeVisible({ timeout: 10_000 });
      } finally {
        await context.close();
      }
    } finally {
      await api.dispose();
    }
  });

  test('member can delete account with password and reuse the phone number', async ({ browser }) => {
    const api = await request.newContext({
      baseURL: apiBaseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
      },
    });

    try {
      const member = await registerMember(api, uniqueText('e2e-delete'));
      const context = await authenticatedContext(() => browser.newContext({ viewport: { width: 390, height: 844 } }), member);

      try {
        const page = await context.newPage();
        await page.goto(`${webBaseURL}/account-settings`);
        await expect(page.getByRole('button', { name: '계정 탈퇴' })).toBeVisible();
        await page.getByLabel('탈퇴 확인 비밀번호').fill('1234');
        const [deleteResponse] = await Promise.all([
          page.waitForResponse((response) => response.url().endsWith('/auth/me') && response.request().method() === 'DELETE'),
          page.getByRole('button', { name: '계정 탈퇴' }).click(),
        ]);
        expect(deleteResponse.status()).toBe(204);
        await expect(page.getByText('최근 교환글', { exact: true })).toBeVisible({ timeout: 10_000 });
      } finally {
        await context.close();
      }

      const oldLoginResponse = await api.post('auth/login', {
        data: {
          password: '1234',
          phoneNumber: member.user.phoneNumber,
        },
      });
      expect(oldLoginResponse.status()).toBe(400);

      const reuseResponse = await api.post('auth/register', {
        data: {
          nickname: uniqueText('reuse', 20),
          password: '1234',
          phoneNumber: member.user.phoneNumber,
        },
      });
      expect(reuseResponse.status()).toBe(201);
    } finally {
      await api.dispose();
    }
  });
});
