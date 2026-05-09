import { expect, test, type Page, type Request as PlaywrightRequest, type Route } from '@playwright/test';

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
  };
}

const rawApiBaseURL = process.env.E2E_API_BASE_URL ?? 'http://localhost:8080/api';
const apiBaseURL = rawApiBaseURL.endsWith('/') ? rawApiBaseURL : `${rawApiBaseURL}/`;
const webBaseURL = process.env.E2E_WEB_BASE_URL ?? 'http://127.0.0.1:19006';
const sessionStorageKey = 'seat-exchange.session';
const adminPhoneNumber = process.env.E2E_ADMIN_PHONE_NUMBER ?? '01012341234';
const adminPassword = process.env.E2E_ADMIN_PASSWORD ?? '1234';

async function registerMember(): Promise<AuthSession> {
  const response = await fetch(`${apiBaseURL}auth/register`, {
    body: JSON.stringify({
      nickname: uniqueText('failure-state', 20),
      password: '1234',
      phoneNumber: uniquePhoneNumber(),
    }),
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    method: 'POST',
  });

  expect(response.status).toBe(201);
  return response.json() as Promise<AuthSession>;
}

async function loginAdmin(): Promise<AuthSession> {
  const response = await fetch(`${apiBaseURL}auth/login`, {
    body: JSON.stringify({
      password: adminPassword,
      phoneNumber: adminPhoneNumber,
    }),
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    method: 'POST',
  });

  expect(response.status).toBe(200);
  return response.json() as Promise<AuthSession>;
}

async function installSession(page: Page, session: AuthSession) {
  await page.addInitScript(({ key, value }) => {
    window.localStorage.setItem(key, value);
  }, {
    key: sessionStorageKey,
    value: JSON.stringify(session),
  });
}

async function failMatchingRequestsUntilRetry(
  page: Page,
  predicate: (request: PlaywrightRequest, url: URL) => boolean,
  options: { abortCode?: Parameters<Route['abort']>[0] } = {},
) {
  let failing = true;

  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());

    if (!predicate(request, url) || !failing) {
      await route.continue();
      return;
    }

    if (options.abortCode) {
      await route.abort(options.abortCode);
      return;
    }

    await route.fulfill({
      body: JSON.stringify({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'temporary test failure',
      }),
      contentType: 'application/json',
      status: 500,
    });
  });

  return () => {
    failing = false;
  };
}

async function waitForSuccessfulRequest(page: Page, predicate: (request: PlaywrightRequest, url: URL) => boolean) {
  return page.waitForResponse((response) => {
    const request = response.request();
    const url = new URL(request.url());
    return predicate(request, url) && response.ok();
  });
}

const isExchangeRequestListRequest = (request: PlaywrightRequest, url: URL) =>
  request.method() === 'GET' && url.pathname.endsWith('/api/exchange-requests');

const isConcertCalendarRequest = (request: PlaywrightRequest, url: URL) =>
  request.method() === 'GET' && url.pathname.endsWith('/api/concert-calendar');

const isWishlistListRequest = (request: PlaywrightRequest, url: URL) =>
  request.method() === 'GET' && url.pathname.endsWith('/api/exchange-request-wishlists');

const isChatRoomsListRequest = (request: PlaywrightRequest, url: URL) =>
  request.method() === 'GET' && url.pathname.endsWith('/api/chat-rooms');

const isAdminConcertEventsListRequest = (request: PlaywrightRequest, url: URL) =>
  request.method() === 'GET' && url.pathname.endsWith('/api/admin/concert-events');

const isAdminSupportTicketsListRequest = (request: PlaywrightRequest, url: URL) =>
  request.method() === 'GET' && url.pathname.endsWith('/api/admin/support/tickets');

test.describe('recoverable failure states', () => {
  test('home keeps a recoverable state when the recent exchange list fails', async ({ page }) => {
    const allowRetry = await failMatchingRequestsUntilRetry(page, isExchangeRequestListRequest);

    await page.goto(`${webBaseURL}/home`);
    await expect(page.getByText('최근 교환글을 불러오지 못했습니다.')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: '다시 시도' })).toBeVisible();

    allowRetry();
    await Promise.all([
      waitForSuccessfulRequest(page, isExchangeRequestListRequest),
      page.getByRole('button', { name: '다시 시도' }).click(),
    ]);
    await expect(page.getByText('최근 교환글을 불러오지 못했습니다.')).toHaveCount(0);
  });

  test('calendar keeps a recoverable state when the monthly event API fails', async ({ page }) => {
    const allowRetry = await failMatchingRequestsUntilRetry(page, isConcertCalendarRequest);

    await page.goto(`${webBaseURL}/calendar`);
    await expect(page.getByText('공연 정보를 불러오지 못했습니다.')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: '다시 시도' })).toBeVisible();

    allowRetry();
    await Promise.all([
      waitForSuccessfulRequest(page, isConcertCalendarRequest),
      page.getByRole('button', { name: '다시 시도' }).click(),
    ]);
    await expect(page.getByText('공연 정보를 불러오지 못했습니다.')).toHaveCount(0);
  });

  test('wishlist keeps a recoverable state when the authenticated list API fails', async ({ page }) => {
    const session = await registerMember();
    await installSession(page, session);
    const allowRetry = await failMatchingRequestsUntilRetry(page, isWishlistListRequest);

    await page.goto(`${webBaseURL}/exchange-wishlist`);
    await expect(page.getByText('위시리스트를 불러오지 못했습니다.')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: '다시 시도' })).toBeVisible();

    allowRetry();
    await Promise.all([
      waitForSuccessfulRequest(page, isWishlistListRequest),
      page.getByRole('button', { name: '다시 시도' }).click(),
    ]);
    await expect(page.getByText('위시리스트를 불러오지 못했습니다.')).toHaveCount(0);
  });

  test('chat room list keeps a recoverable state when the authenticated list API fails', async ({ page }) => {
    const session = await registerMember();
    await installSession(page, session);
    const allowRetry = await failMatchingRequestsUntilRetry(page, isChatRoomsListRequest);

    await page.goto(`${webBaseURL}/chat-rooms`);
    await expect(page.getByText('채팅 목록을 불러오지 못했습니다.')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: '다시 시도' })).toBeVisible();

    allowRetry();
    await Promise.all([
      waitForSuccessfulRequest(page, isChatRoomsListRequest),
      page.getByRole('button', { name: '다시 시도' }).click(),
    ]);
    await expect(page.getByText('채팅 목록을 불러오지 못했습니다.')).toHaveCount(0);
  });

  test('explore keeps a recoverable state when the list request is disconnected', async ({ page }) => {
    const allowRetry = await failMatchingRequestsUntilRetry(page, isExchangeRequestListRequest, {
      abortCode: 'internetdisconnected',
    });

    await page.goto(`${webBaseURL}/explore`);
    await expect(page.getByText('교환글을 불러오지 못했습니다.').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: '다시 시도' })).toBeVisible();

    allowRetry();
    await Promise.all([
      waitForSuccessfulRequest(page, isExchangeRequestListRequest),
      page.getByRole('button', { name: '다시 시도' }).click(),
    ]);
    await expect(page.getByText('교환글을 불러오지 못했습니다.')).toHaveCount(0);
  });

  test('calendar keeps a recoverable state when the monthly event request times out', async ({ page }) => {
    const allowRetry = await failMatchingRequestsUntilRetry(page, isConcertCalendarRequest, {
      abortCode: 'timedout',
    });

    await page.goto(`${webBaseURL}/calendar`);
    await expect(page.getByText('공연 정보를 불러오지 못했습니다.')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: '다시 시도' })).toBeVisible();

    allowRetry();
    await Promise.all([
      waitForSuccessfulRequest(page, isConcertCalendarRequest),
      page.getByRole('button', { name: '다시 시도' }).click(),
    ]);
    await expect(page.getByText('공연 정보를 불러오지 못했습니다.')).toHaveCount(0);
  });

  test('admin concert event list keeps a recoverable state when the operations API fails', async ({ page }) => {
    const admin = await loginAdmin();
    await installSession(page, admin);
    const allowRetry = await failMatchingRequestsUntilRetry(page, isAdminConcertEventsListRequest);

    await page.goto(`${webBaseURL}/admin/concert-events`);
    await expect(page.getByText('목록을 불러오지 못했습니다.')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: '다시 시도' })).toBeVisible();

    allowRetry();
    await Promise.all([
      waitForSuccessfulRequest(page, isAdminConcertEventsListRequest),
      page.getByRole('button', { name: '다시 시도' }).click(),
    ]);
    await expect(page.getByText('목록을 불러오지 못했습니다.')).toHaveCount(0);
  });

  test('admin support ticket list keeps a recoverable state when the operations API fails', async ({ page }) => {
    const admin = await loginAdmin();
    await installSession(page, admin);
    const allowRetry = await failMatchingRequestsUntilRetry(page, isAdminSupportTicketsListRequest);

    await page.goto(`${webBaseURL}/admin/support-tickets`);
    await expect(page.getByText('문의 목록을 불러오지 못했습니다.')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: '다시 시도' })).toBeVisible();

    allowRetry();
    await Promise.all([
      waitForSuccessfulRequest(page, isAdminSupportTicketsListRequest),
      page.getByRole('button', { name: '다시 시도' }).click(),
    ]);
    await expect(page.getByText('문의 목록을 불러오지 못했습니다.')).toHaveCount(0);
  });
});
