import { expect, request, test, type APIRequestContext, type Browser, type BrowserContext, type Page } from '@playwright/test';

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

interface ExchangeRequestListResponse {
  content: {
    id: number;
    eventName: string;
  }[];
}

const rawApiBaseURL = process.env.E2E_API_BASE_URL ?? 'http://localhost:8080/api';
const apiBaseURL = rawApiBaseURL.endsWith('/') ? rawApiBaseURL : `${rawApiBaseURL}/`;
const webBaseURL = process.env.E2E_WEB_BASE_URL ?? 'http://127.0.0.1:19006';
const adminPhoneNumber = process.env.E2E_ADMIN_PHONE_NUMBER ?? '01012341234';
const adminPassword = process.env.E2E_ADMIN_PASSWORD ?? '1234';
const sessionStorageKey = 'seat-exchange.session';

test.use({
  viewport: {
    height: 844,
    width: 390,
  },
});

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
      artistName: 'E2E Shell Artist',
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

async function createPublishedConcertEvent(api: APIRequestContext, admin: AuthSession, eventName: string) {
  const response = await api.post('admin/concert-events', {
    headers: {
      Authorization: `Bearer ${admin.accessToken}`,
    },
    data: {
      artistName: 'E2E Shell Artist',
      bookingUrl: null,
      description: 'E2E shell concert detail',
      eventDateTime: '2026-04-22T19:30:00',
      eventName,
      posterImageUrl: null,
      reservationOpenAt: null,
      sourceLink: null,
      status: 'SCHEDULED',
      timezone: 'Asia/Seoul',
      venueName: 'E2E Shell Hall',
      visibility: 'PUBLISHED',
    },
  });

  expect(response.status()).toBe(201);
  return response.json() as Promise<{ id: number }>;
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

async function authenticatedContext(browser: Browser, session: AuthSession) {
  const context = await browser.newContext({
    viewport: {
      height: 844,
      width: 390,
    },
  });
  await context.addInitScript(({ key, value }) => {
    window.localStorage.setItem(key, value);
  }, {
    key: sessionStorageKey,
    value: JSON.stringify(session),
  });
  return context;
}

function collectConsoleFailures(page: Page) {
  const failures: string[] = [];
  const isIgnoredFailure = (text: string) =>
    text.includes("Failed to read the 'localStorage' property from 'Window': Access is denied for this document.");

  page.on('console', (message) => {
    const text = message.text();

    if (!isIgnoredFailure(text) && (message.type() === 'error' || text.includes('GO_BACK') || text.includes('was not handled by any navigator'))) {
      failures.push(text);
    }
  });
  page.on('pageerror', (error) => {
    if (!isIgnoredFailure(error.message)) {
      failures.push(error.message);
    }
  });

  return failures;
}

async function expectBottomNav(page: Page, active: 'home' | 'explore' | 'register' | 'calendar' | 'more') {
  const nav = page.locator('[data-testid="bottom-navigation"]:visible').first();

  await expect(nav).toBeVisible();
  await expect(page.locator(`[data-testid="bottom-nav-${active}-active"]:visible`).first()).toBeVisible();

  const box = await nav.boundingBox();
  expect(box?.width).toBeLessThanOrEqual(390);
  expect(box?.x).toBeGreaterThanOrEqual(0);
}

async function expectNoBottomNav(page: Page) {
  await expect(page.locator('[data-testid="bottom-navigation"]:visible')).toHaveCount(0);
}

async function expectAuthCloseTarget(page: Page, path: string, expectedUrlPattern: RegExp) {
  await page.goto(`${webBaseURL}${path}`);
  await expect(page).toHaveURL(/\/auth\/login\?returnTo=/);
  await expectNoBottomNav(page);
  await page.locator('[data-testid="auth-close-button"]:visible').first().click();
  await expect(page).toHaveURL(expectedUrlPattern);
}

test.describe('mobile shell navigation policy', () => {
  test('keeps bottom navigation on user IA screens and falls back safely on direct-entry back buttons', async ({ browser }) => {
    const api = await request.newContext({
      baseURL: apiBaseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
      },
    });

    try {
      const admin = await login(api, adminPhoneNumber, adminPassword);
      const owner = await registerMember(api, uniqueText('e2e-shell-owner'));
      const member = await registerMember(api, uniqueText('e2e-shell-member'));
      const exchangeRequest = await createExchangeRequest(api, owner, uniqueText('e2e-shell-exchange'));
      const concertEventName = uniqueText('e2e-shell-concert');
      const concertEvent = await createPublishedConcertEvent(api, admin, concertEventName);
      const myExchangeResponse = await getMyExchangeRequests(api, member);
      const context = await authenticatedContext(browser, member);
      const page = await context.newPage();
      const consoleFailures = collectConsoleFailures(page);

      try {
        await page.goto(`${webBaseURL}/exchange-requests/${exchangeRequest.id}`);
        await expectBottomNav(page, 'explore');
        await expect(page.getByText('교환글', { exact: true })).toHaveCount(1);
        await page.locator('[data-testid="screen-back-button"]:visible').first().click();
        await expect(page.getByTestId('explore-search-input')).toBeVisible({ timeout: 10_000 });
        await expectBottomNav(page, 'explore');

        await page.goto(`${webBaseURL}/concert-events/${concertEvent.id}`);
        await expectBottomNav(page, 'calendar');
        await expect(page.getByText(concertEventName)).toBeVisible();
        await expect(page.getByTestId('screen-back-button')).toBeVisible();
        await page.locator('[data-testid="screen-back-button"]:visible').first().click();
        await expect(page.getByText('공연 일정')).toBeVisible({ timeout: 10_000 });
        await expectBottomNav(page, 'calendar');

        await page.goto(`${webBaseURL}/notifications`);
        await expectBottomNav(page, 'more');
        await page.locator('[data-testid="screen-back-button"]:visible').first().click();
        await expect(page.getByText('내 활동').first()).toBeVisible({ timeout: 10_000 });
        await expectBottomNav(page, 'more');

        await page.goto(`${webBaseURL}/more`);
        await page.getByRole('button', { name: /내 등록 글/ }).click();
        expect(myExchangeResponse.status()).toBe(200);
        const myExchangeList = await myExchangeResponse.json() as ExchangeRequestListResponse;
        expect(myExchangeList.content).toHaveLength(0);
        await expect(page.getByText('작성한 교환글이 없습니다.', { exact: true })).toBeVisible();
        await expectBottomNav(page, 'more');
        await page.locator('[data-testid="screen-back-button"]:visible').first().click();
        await expect(page.getByText('최근 활동').last()).toBeVisible();

        await page.getByRole('button', { name: /고객지원/ }).click();
        await expect(page.locator('[data-testid="screen-header"]:visible').first()).toContainText('고객지원');
        await expect(page.getByText('문의', { exact: true })).toBeVisible();
        await expectBottomNav(page, 'more');
        await page.locator('[data-testid="screen-back-button"]:visible').first().click();
        await expect(page.getByText('최근 활동').last()).toBeVisible();

        await page.getByRole('button', { name: /계정 설정/ }).click();
        await expect(page.locator('[data-testid="screen-header"]:visible').first()).toContainText('계정 설정');
        await expect(page.getByText('현재 계정')).toBeVisible();
        await expectBottomNav(page, 'more');
        await page.locator('[data-testid="screen-back-button"]:visible').first().click();
        await expect(page.getByText('최근 활동').last()).toBeVisible();

        await page.goto(`${webBaseURL}/exchange-wishlist`);
        await expectBottomNav(page, 'more');
        await expect(page.getByText('위시리스트', { exact: true })).toBeVisible();

        await page.goto(`${webBaseURL}/chat-rooms`);
        await expectBottomNav(page, 'more');
        await page.locator('[data-testid="screen-back-button"]:visible').first().click();
        await expect(page.getByText('최근 활동').last()).toBeVisible();
        await expectBottomNav(page, 'more');

        expect(consoleFailures).toEqual([]);
      } finally {
        await context.close();
      }
    } finally {
      await api.dispose();
    }
  });

  test('keeps immersive and separated screens outside the bottom navigation shell', async ({ browser }) => {
    const api = await request.newContext({
      baseURL: apiBaseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
      },
    });

    try {
      const admin = await login(api, adminPhoneNumber, adminPassword);
      const owner = await registerMember(api, uniqueText('e2e-shell-chat-owner'));
      const guest = await registerMember(api, uniqueText('e2e-shell-chat-guest'));
      const exchangeRequest = await createExchangeRequest(api, owner, uniqueText('e2e-shell-chat'));
      const chatRoom = await openChatRoom(api, guest, exchangeRequest.id);

      const guestContext = await authenticatedContext(browser, guest);
      const adminContext = await authenticatedContext(browser, admin);
      const anonymousContext = await browser.newContext({
        viewport: {
          height: 844,
          width: 390,
        },
      });
      const guestPage = await guestContext.newPage();
      const adminPage = await adminContext.newPage();
      const anonymousPage = await anonymousContext.newPage();
      const failures = [
        ...collectConsoleFailures(guestPage),
        ...collectConsoleFailures(adminPage),
        ...collectConsoleFailures(anonymousPage),
      ];

      try {
        await anonymousPage.goto(`${webBaseURL}/auth/login`);
        await expectNoBottomNav(anonymousPage);
        await anonymousPage.goto(`${webBaseURL}/auth/register`);
        await expectNoBottomNav(anonymousPage);

        await adminPage.goto(`${webBaseURL}/admin/concert-events`);
        await expectNoBottomNav(adminPage);
        await expect(adminPage.getByText('콘서트 관리')).toHaveCount(1);

        await guestPage.goto(`${webBaseURL}/chat-rooms/${chatRoom.room.id}`);
        await expect(guestPage.getByPlaceholder('메시지를 입력하세요')).toBeEnabled({ timeout: 15_000 });
        await expectNoBottomNav(guestPage);

        expect(failures).toEqual([]);
      } finally {
        await Promise.allSettled([
          guestContext.close(),
          adminContext.close(),
          anonymousContext.close(),
        ]);
      }
    } finally {
      await api.dispose();
    }
  });

  test('keeps guest my hub shortcuts safe without render-time navigation errors', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: {
        height: 844,
        width: 390,
      },
    });
    const page = await context.newPage();
    const consoleFailures = collectConsoleFailures(page);

    try {
      await page.goto(`${webBaseURL}/more`);
      await expectBottomNav(page, 'more');
      await expect(page.getByText('로그인 후 내 활동을 확인하세요')).toBeVisible();

      await page.getByRole('button', { name: '로그인' }).click();
      await expect(page).toHaveURL(/\/auth\/login\?returnTo=/);
      await expectNoBottomNav(page);

      await page.goto(`${webBaseURL}/more`);
      await expect(page.getByText('로그인 후 내 활동을 확인하세요')).toBeVisible();

      await page.goto(`${webBaseURL}/exchange-wishlist`);
      await expect(page).toHaveURL(/\/auth\/login\?returnTo=/);
      await expectNoBottomNav(page);

      await page.goto(`${webBaseURL}/account-settings`);
      await expect(page).toHaveURL(/\/auth\/login\?returnTo=/);
      await expectNoBottomNav(page);

      await page.goto(`${webBaseURL}/more`);
      await page.getByRole('button', { name: /고객지원/ }).click();
      await expect(page.locator('[data-testid="screen-header"]:visible').first()).toContainText('고객지원');
      await expectBottomNav(page, 'more');

      expect(consoleFailures).toEqual([]);
    } finally {
      await context.close();
    }
  });

  test('closes auth returnTo screens to a public fallback instead of looping to protected routes', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: {
        height: 844,
        width: 390,
      },
    });
    const page = await context.newPage();
    const consoleFailures = collectConsoleFailures(page);

    try {
      await expectAuthCloseTarget(page, '/exchange-wishlist', /\/more$/);
      await expectBottomNav(page, 'more');

      await expectAuthCloseTarget(page, '/my-exchanges', /\/more$/);
      await expectBottomNav(page, 'more');

      await expectAuthCloseTarget(page, '/account-settings', /\/more$/);
      await expectBottomNav(page, 'more');

      await page.goto(`${webBaseURL}/exchange-requests/new`);
      await expect(page.getByText('로그인 후 내 좌석 정보를 안전하게 등록할 수 있습니다.')).toBeVisible();
      await expectBottomNav(page, 'register');

      await page.goto(`${webBaseURL}/auth/login?returnTo=${encodeURIComponent('/exchange-wishlist')}`);
      await page.getByText('회원가입').click();
      await expect(page).toHaveURL(/\/auth\/register\?returnTo=/);
      await page.locator('[data-testid="auth-close-button"]:visible').first().click();
      await expect(page).toHaveURL(/\/more$/);
      await expectBottomNav(page, 'more');

      await page.goto(`${webBaseURL}/auth/register?returnTo=${encodeURIComponent('/exchange-requests/new')}`);
      await page.getByText('로그인').click();
      await expect(page).toHaveURL(/\/auth\/login\?returnTo=/);
      await page.locator('[data-testid="auth-close-button"]:visible').first().click();
      await expect(page).toHaveURL(/\/explore$/);
      await expectBottomNav(page, 'explore');

      expect(consoleFailures).toEqual([]);
    } finally {
      await context.close();
    }
  });

  test('returns from auth policy screens and login help to the original auth screen before falling back to my hub', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: {
        height: 844,
        width: 390,
      },
    });
    const page = await context.newPage();
    const consoleFailures = collectConsoleFailures(page);

    try {
      await page.goto(`${webBaseURL}/auth/register?returnTo=${encodeURIComponent('/exchange-wishlist')}`);
      await expect(page.getByText('도움말', { exact: true })).toHaveCount(0);

      await page.getByText('이용약관', { exact: true }).click();
      await expect(page).toHaveURL(/\/terms\?from=/);
      await page.locator('[data-testid="screen-back-button"]:visible').first().click();
      await expect(page).toHaveURL(/\/auth\/register\?returnTo=/);
      await expectNoBottomNav(page);

      await page.goto(`${webBaseURL}/auth/login?returnTo=${encodeURIComponent('/chat-rooms')}`);
      await page.getByText('도움말', { exact: true }).click();
      await expect(page).toHaveURL(/\/support\?from=/);
      await page.locator('[data-testid="screen-back-button"]:visible').first().click();
      await expect(page).toHaveURL(/\/auth\/login\?returnTo=/);
      await expectNoBottomNav(page);

      await page.goto(`${webBaseURL}/support`);
      await page.locator('[data-testid="screen-back-button"]:visible').first().click();
      await expect(page).toHaveURL(/\/more$/);
      await expectBottomNav(page, 'more');

      expect(consoleFailures).toEqual([]);
    } finally {
      await context.close();
    }
  });

  test('applies public and invalid returnTo close policies consistently across auth screens', async ({ browser }) => {
    const api = await request.newContext({
      baseURL: apiBaseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
      },
    });

    try {
      const admin = await login(api, adminPhoneNumber, adminPassword);
      const owner = await registerMember(api, uniqueText('e2e-shell-public-owner'));
      const publicExchange = await createExchangeRequest(api, owner, uniqueText('e2e-shell-public-exchange'));
      const publicConcert = await createPublishedConcertEvent(api, admin, uniqueText('e2e-shell-public-concert'));
      const context = await browser.newContext({
        viewport: {
          height: 844,
          width: 390,
        },
      });
      const page = await context.newPage();
      const consoleFailures = collectConsoleFailures(page);

      try {
        await page.goto(`${webBaseURL}/auth/login?returnTo=${encodeURIComponent(`/exchange-requests/${publicExchange.id}`)}`);
        await expectNoBottomNav(page);
        await page.reload();
        await page.locator('[data-testid="auth-close-button"]:visible').first().click();
        await expect(page).toHaveURL(new RegExp(`/exchange-requests/${publicExchange.id}$`));

        await page.goto(`${webBaseURL}/auth/register?returnTo=${encodeURIComponent(`/concert-events/${publicConcert.id}`)}`);
        await expectNoBottomNav(page);
        await page.locator('[data-testid="auth-close-button"]:visible').first().click();
        await expect(page).toHaveURL(new RegExp(`/concert-events/${publicConcert.id}$`));

        await page.goto(`${webBaseURL}/auth/login?returnTo=${encodeURIComponent('/explore?page=1')}`);
        await page.locator('[data-testid="auth-close-button"]:visible').first().click();
        await expect(page).toHaveURL(/\/explore\?page=1$/);
        await expectBottomNav(page, 'explore');

        await page.goto(`${webBaseURL}/auth/login?returnTo=${encodeURIComponent('/more')}`);
        await page.locator('[data-testid="auth-close-button"]:visible').first().click();
        await expect(page).toHaveURL(/\/more$/);

        await page.goto(`${webBaseURL}/auth/register?returnTo=/more`);
        await page.locator('[data-testid="auth-close-button"]:visible').first().click();
        await expect(page).toHaveURL(/\/more$/);

        await page.goto(`${webBaseURL}/auth/login?returnTo=`);
        await page.locator('[data-testid="auth-close-button"]:visible').first().click();
        await expect(page).toHaveURL(/\/home$/);
        await expectBottomNav(page, 'home');

        await page.goto(`${webBaseURL}/auth/register?returnTo=${encodeURIComponent('https://evil.example/path')}`);
        await page.locator('[data-testid="auth-close-button"]:visible').first().click();
        await expect(page).toHaveURL(/\/home$/);
        await expectBottomNav(page, 'home');

        await page.goto(`${webBaseURL}/auth/login?returnTo=not-a-route`);
        await page.locator('[data-testid="auth-close-button"]:visible').first().click();
        await expect(page).toHaveURL(/\/home$/);
        await expectBottomNav(page, 'home');

        expect(consoleFailures).toEqual([]);
      } finally {
        await context.close();
      }
    } finally {
      await api.dispose();
    }
  });

  test('filters explore results with url query sync and clear on mobile', async ({ browser }) => {
    const api = await request.newContext({
      baseURL: apiBaseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
      },
    });

    try {
      const owner = await registerMember(api, uniqueText('e2e-shell-search-owner'));
      const searchKeyword = uniqueText('ShellSearch');
      await createExchangeRequest(api, owner, `${searchKeyword} Concert`);

      const context = await browser.newContext({
        viewport: {
          height: 844,
          width: 390,
        },
      });
      const page = await context.newPage();
      const consoleFailures = collectConsoleFailures(page);

      try {
        await page.goto(`${webBaseURL}/explore?q=${encodeURIComponent(searchKeyword)}`);
        await expectBottomNav(page, 'explore');
        await expect(page.getByTestId('explore-search-input')).toHaveValue(searchKeyword);
        await expect(page.getByText(`${searchKeyword} Concert`)).toBeVisible({ timeout: 10_000 });
        await expect(page).toHaveURL(new RegExp(`/explore\\?q=${searchKeyword}`));

        await page.getByTestId('explore-search-input').fill('no-match-shell-query');
        await page.getByTestId('explore-search-input').press('Enter');
        await expect(page.getByText('검색 결과가 없습니다.')).toBeVisible({ timeout: 10_000 });

        await page.getByTestId('explore-search-clear').click();
        await expect(page.getByTestId('explore-search-input')).toHaveValue('');
        await expect(page.getByText(`${searchKeyword} Concert`)).toBeVisible({ timeout: 10_000 });
        await expect(page).toHaveURL(new RegExp('/explore\\?page=0&size=20&sort=latest$'));

        expect(consoleFailures).toEqual([]);
      } finally {
        await context.close();
      }
    } finally {
      await api.dispose();
    }
  });
});
