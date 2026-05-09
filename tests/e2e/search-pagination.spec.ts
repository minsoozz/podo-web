import { expect, request, test, type APIRequestContext, type Page, type Request as PlaywrightRequest } from '@playwright/test';

import { uniquePhoneNumber, uniqueText } from './support/e2e-data';

interface AuthSession {
  accessToken: string;
}

interface ExchangeRequestDetail {
  id: number;
}

const rawApiBaseURL = process.env.E2E_API_BASE_URL ?? 'http://localhost:8080/api';
const apiBaseURL = rawApiBaseURL.endsWith('/') ? rawApiBaseURL : `${rawApiBaseURL}/`;
const webBaseURL = process.env.E2E_WEB_BASE_URL ?? 'http://127.0.0.1:19006';

test.use({
  viewport: {
    height: 844,
    width: 390,
  },
});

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

async function createExchangeRequest(
  api: APIRequestContext,
  owner: AuthSession,
  eventName: string,
  options?: {
    eventDateTime?: string;
    venueSection?: string;
  },
) {
  const response = await api.post('exchange-requests', {
    headers: {
      Authorization: `Bearer ${owner.accessToken}`,
    },
    multipart: {
      artistName: 'E2E Search Artist',
      desiredRow: 'B',
      desiredSection: '2층',
      eventDateTime: options?.eventDateTime ?? '2026-05-10T19:30:00',
      eventName,
      seatNumber: '12',
      seatRow: 'A',
      venueSection: options?.venueSection ?? '1층',
    },
  });

  expect(response.status()).toBe(201);
  return response.json() as Promise<ExchangeRequestDetail>;
}

async function createWishlist(api: APIRequestContext, member: AuthSession, exchangeRequestId: number) {
  const response = await api.post('exchange-request-wishlists', {
    headers: {
      Authorization: `Bearer ${member.accessToken}`,
    },
    data: {
      exchangeRequestId,
    },
  });

  expect(response.status()).toBe(201);
}

function isExchangeRequestsListRequest(request: PlaywrightRequest) {
  if (request.method() !== 'GET') {
    return false;
  }

  const url = new URL(request.url());
  return url.pathname.endsWith('/api/exchange-requests');
}

function trackExchangeRequestListCalls(page: Page) {
  const calls: URL[] = [];

  page.on('requestfinished', (request) => {
    if (!isExchangeRequestsListRequest(request)) {
      return;
    }

    calls.push(new URL(request.url()));
  });

  return calls;
}

async function waitForExchangeRequestListRequest(page: Page, action: () => Promise<void> | void) {
  const requestPromise = page.waitForRequest((request) => isExchangeRequestsListRequest(request));
  const responsePromise = page.waitForResponse((response) => isExchangeRequestsListRequest(response.request()) && response.ok());

  await Promise.all([requestPromise, responsePromise, Promise.resolve(action())]);
  return new URL((await requestPromise).url());
}

async function seedExploreSearchScenario(api: APIRequestContext) {
  const owner = await registerMember(api, uniqueText('e2e-search-owner'));
  const keyword = uniqueText('PaginationSearch');
  const firstMatch = `${keyword} Alpha`;
  const secondMatch = `${keyword} Beta`;

  await createExchangeRequest(api, owner, firstMatch);
  await createExchangeRequest(api, owner, secondMatch);

  return {
    firstMatch,
    keyword,
    noMatch: `NoResult${Date.now()}`,
    secondMatch,
  };
}

test.describe('explore search request behavior on mobile', () => {
  test('does not refetch while typing before submit', async ({ browser }) => {
    const api = await request.newContext({
      baseURL: apiBaseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
      },
    });

    try {
      const { firstMatch, keyword } = await seedExploreSearchScenario(api);

      const context = await browser.newContext({
        viewport: {
          height: 844,
          width: 390,
        },
      });
      const page = await context.newPage();
      const calls = trackExchangeRequestListCalls(page);

      try {
        await page.goto(`${webBaseURL}/explore`);
        await expect(page.getByTestId('explore-search-input')).toBeVisible({ timeout: 10_000 });
        await expect(page.getByText(firstMatch)).toBeVisible({ timeout: 10_000 });
        const initialCallCount = calls.length;
        expect(initialCallCount).toBeGreaterThan(0);

        await page.getByTestId('explore-search-input').pressSequentially(keyword, { delay: 80 });
        await page.waitForTimeout(500);
        expect(calls).toHaveLength(initialCallCount);
      } finally {
        await context.close();
      }
    } finally {
      await api.dispose();
    }
  });

  test('submits exactly one search request and resets empty results back to the full list', async ({ browser }) => {
    const api = await request.newContext({
      baseURL: apiBaseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
      },
    });

    try {
      const { firstMatch, keyword, noMatch, secondMatch } = await seedExploreSearchScenario(api);

      const context = await browser.newContext({
        viewport: {
          height: 844,
          width: 390,
        },
      });
      const page = await context.newPage();
      const calls = trackExchangeRequestListCalls(page);

      try {
        await page.goto(`${webBaseURL}/explore`);
        await expect(page.getByTestId('explore-search-input')).toBeVisible({ timeout: 10_000 });
        await expect(page.getByText(firstMatch)).toBeVisible({ timeout: 10_000 });
        const initialCallCount = calls.length;

        await page.getByTestId('explore-search-input').fill(keyword);
        const searchButton = page.getByTestId('explore-search-submit');
        await expect(searchButton).toBeVisible({ timeout: 3_000 });
        const searchUrl = await waitForExchangeRequestListRequest(page, async () => {
          await searchButton.click();
        });

        await expect(page.getByText(firstMatch)).toBeVisible({ timeout: 10_000 });
        await expect(page.getByText(secondMatch)).toBeVisible({ timeout: 10_000 });
        expect(calls).toHaveLength(initialCallCount + 1);
        expect(searchUrl.searchParams.get('q')).toBe(keyword);
        expect(searchUrl.searchParams.get('page')).toBe('0');
        expect(searchUrl.searchParams.get('size')).toBe('20');
        expect(searchUrl.searchParams.get('sort')).toBe('latest');

        const emptyUrl = await waitForExchangeRequestListRequest(page, async () => {
          await page.getByTestId('explore-search-input').fill(noMatch);
          await page.getByTestId('explore-search-input').press('Enter');
        });

        await expect(page.getByText('검색 결과가 없습니다.')).toBeVisible({ timeout: 10_000 });
        await expect(page.getByRole('button', { name: '조건 지우기' })).toBeVisible();
        expect(calls).toHaveLength(initialCallCount + 2);
        expect(emptyUrl.searchParams.get('q')).toBe(noMatch);
        expect(emptyUrl.searchParams.get('page')).toBe('0');
        expect(emptyUrl.searchParams.get('size')).toBe('20');
        expect(emptyUrl.searchParams.get('sort')).toBe('latest');

        const resetUrl = await waitForExchangeRequestListRequest(page, async () => {
          await page.getByRole('button', { name: '조건 지우기' }).click();
        });

        await expect(page.getByTestId('explore-search-input')).toHaveValue('');
        await expect(page.getByText(firstMatch)).toBeVisible({ timeout: 10_000 });
        await expect(page.getByText(secondMatch)).toBeVisible({ timeout: 10_000 });
        expect(calls).toHaveLength(initialCallCount + 3);
        expect(resetUrl.searchParams.get('q')).toBeNull();
        expect(resetUrl.searchParams.get('page')).toBe('0');
        expect(resetUrl.searchParams.get('size')).toBe('20');
        expect(resetUrl.searchParams.get('sort')).toBe('latest');
      } finally {
        await context.close();
      }
    } finally {
      await api.dispose();
    }
  });

  test('reflects sort changes in the request and resets the query back to page=0', async ({ browser }) => {
    const api = await request.newContext({
      baseURL: apiBaseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
      },
    });

    try {
      const owner = await registerMember(api, `e2e-sort-owner-${Date.now()}`);
      const keyword = `SortSearch${Date.now()}`;
      const nearEvent = `${keyword} Near`;
      const farEvent = `${keyword} Far`;

      await createExchangeRequest(api, owner, nearEvent, { eventDateTime: '2026-05-01T19:30:00' });
      await createExchangeRequest(api, owner, farEvent, { eventDateTime: '2026-06-01T19:30:00' });

      const context = await browser.newContext({
        viewport: {
          height: 844,
          width: 390,
        },
      });
      const page = await context.newPage();

      try {
        await page.goto(`${webBaseURL}/explore?q=${encodeURIComponent(keyword)}&page=0&size=20&sort=latest`);
        await expect(page.getByText(nearEvent)).toBeVisible({ timeout: 10_000 });
        await expect(page.getByText(farEvent)).toBeVisible({ timeout: 10_000 });

        const sortUrl = await waitForExchangeRequestListRequest(page, async () => {
          await page.getByTestId('explore-sort-eventDateSoon').click();
        });

        expect(sortUrl.searchParams.get('q')).toBe(keyword);
        expect(sortUrl.searchParams.get('page')).toBe('0');
        expect(sortUrl.searchParams.get('size')).toBe('20');
        expect(sortUrl.searchParams.get('sort')).toBe('eventDateSoon');
        await expect.poll(async () => {
          const bodyText = await page.locator('body').innerText();
          return bodyText.indexOf(nearEvent) < bodyText.indexOf(farEvent);
        }).toBe(true);
      } finally {
        await context.close();
      }
    } finally {
      await api.dispose();
    }
  });

  test('sorts by interest using wishlist count and stable latest tie breaker', async ({ browser }) => {
    const api = await request.newContext({
      baseURL: apiBaseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
      },
    });

    try {
      const owner = await registerMember(api, `e2e-interest-owner-${Date.now()}`);
      const keyword = `InterestSearch${Date.now()}`;
      const lowInterestEvent = `${keyword} Low`;
      const highInterestEvent = `${keyword} High`;
      const highTieEvent = `${keyword} Tie`;
      const lowInterestRequest = await createExchangeRequest(api, owner, lowInterestEvent);
      const highInterestRequest = await createExchangeRequest(api, owner, highInterestEvent);
      const highTieRequest = await createExchangeRequest(api, owner, highTieEvent);

      await createWishlist(api, await registerMember(api, `e2e-interest-a-${Date.now()}`), highInterestRequest.id);
      await createWishlist(api, await registerMember(api, `e2e-interest-b-${Date.now()}`), highInterestRequest.id);
      await createWishlist(api, await registerMember(api, `e2e-interest-c-${Date.now()}`), highTieRequest.id);
      await createWishlist(api, await registerMember(api, `e2e-interest-d-${Date.now()}`), highTieRequest.id);
      await createWishlist(api, await registerMember(api, `e2e-interest-e-${Date.now()}`), lowInterestRequest.id);

      const context = await browser.newContext({
        viewport: {
          height: 844,
          width: 390,
        },
      });
      const page = await context.newPage();

      try {
        await page.goto(`${webBaseURL}/explore?q=${encodeURIComponent(keyword)}&page=0&size=20&sort=latest`);
        await expect(page.getByText(highInterestEvent)).toBeVisible({ timeout: 10_000 });

        const interestUrl = await waitForExchangeRequestListRequest(page, async () => {
          await page.getByTestId('explore-sort-interest').click();
        });

        expect(interestUrl.searchParams.get('q')).toBe(keyword);
        expect(interestUrl.searchParams.get('page')).toBe('0');
        expect(interestUrl.searchParams.get('size')).toBe('20');
        expect(interestUrl.searchParams.get('sort')).toBe('interest');
        await expect.poll(async () => {
          const bodyText = await page.locator('body').innerText();
          return bodyText.indexOf(highTieEvent) < bodyText.indexOf(highInterestEvent)
            && bodyText.indexOf(highInterestEvent) < bodyText.indexOf(lowInterestEvent);
        }).toBe(true);
      } finally {
        await context.close();
      }
    } finally {
      await api.dispose();
    }
  });

  test('applies mobile filters and preserves them when sort changes', async ({ browser }) => {
    const api = await request.newContext({
      baseURL: apiBaseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
      },
    });

    try {
      const owner = await registerMember(api, `e2e-filter-owner-${Date.now()}`);
      const keyword = `FilterSearch${Date.now()}`;
      const matchingEvent = `${keyword} Match`;
      const wrongDateEvent = `${keyword} WrongDate`;

      await createExchangeRequest(api, owner, matchingEvent, {
        eventDateTime: '2026-05-10T19:30:00',
      });
      await createExchangeRequest(api, owner, wrongDateEvent, {
        eventDateTime: '2026-05-11T19:30:00',
      });

      const context = await browser.newContext({
        viewport: {
          height: 844,
          width: 390,
        },
      });
      const page = await context.newPage();

      try {
        await page.goto(`${webBaseURL}/explore`);
        await expect(page.getByTestId('explore-search-input')).toBeVisible({ timeout: 10_000 });
        await page.getByRole('button', { name: '기간 검색 열기' }).click();

        const filteredUrl = await waitForExchangeRequestListRequest(page, async () => {
          await page.getByTestId('explore-search-input').fill(keyword);
          await page.getByTestId('explore-filter-event-start-date').fill('2026-05-10');
          await page.getByTestId('explore-filter-event-end-date').fill('2026-05-10');
          await page.getByTestId('explore-search-submit').click();
        });

        expect(filteredUrl.searchParams.get('q')).toBe(keyword);
        expect(filteredUrl.searchParams.get('eventStartDate')).toBe('2026-05-10');
        expect(filteredUrl.searchParams.get('eventEndDate')).toBe('2026-05-10');
        expect(filteredUrl.searchParams.get('status')).toBe('OPEN');
        expect(filteredUrl.searchParams.get('page')).toBe('0');
        expect(filteredUrl.searchParams.get('size')).toBe('20');
        expect(filteredUrl.searchParams.get('sort')).toBe('latest');
        await expect(page.getByText(matchingEvent)).toBeVisible({ timeout: 10_000 });
        await expect(page.getByText(wrongDateEvent)).toHaveCount(0);

        const sortUrl = await waitForExchangeRequestListRequest(page, async () => {
          await page.getByTestId('explore-sort-eventDateSoon').click();
        });

        expect(sortUrl.searchParams.get('q')).toBe(keyword);
        expect(sortUrl.searchParams.get('eventStartDate')).toBe('2026-05-10');
        expect(sortUrl.searchParams.get('eventEndDate')).toBe('2026-05-10');
        expect(sortUrl.searchParams.get('status')).toBe('OPEN');
        expect(sortUrl.searchParams.get('page')).toBe('0');
        expect(sortUrl.searchParams.get('size')).toBe('20');
        expect(sortUrl.searchParams.get('sort')).toBe('eventDateSoon');
        await expect(page.getByText(matchingEvent)).toBeVisible({ timeout: 10_000 });
      } finally {
        await context.close();
      }
    } finally {
      await api.dispose();
    }
  });

  test('loads page=1 with a load-more action and appends the next page of results', async ({ browser }) => {
    const api = await request.newContext({
      baseURL: apiBaseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
      },
    });

    try {
      const owner = await registerMember(api, `e2e-load-more-owner-${Date.now()}`);
      const keyword = `LoadMoreSearch${Date.now()}`;
      const oldestEvent = `${keyword} 00`;
      const newestEvent = `${keyword} 21`;

      for (let index = 0; index < 22; index += 1) {
        await createExchangeRequest(api, owner, `${keyword} ${String(index).padStart(2, '0')}`);
      }

      const context = await browser.newContext({
        viewport: {
          height: 844,
          width: 390,
        },
      });
      const page = await context.newPage();

      try {
        await page.goto(`${webBaseURL}/explore?q=${encodeURIComponent(keyword)}&page=0&size=20&sort=latest`);
        await expect(page.getByText(newestEvent)).toBeVisible({ timeout: 10_000 });
        await expect(page.getByText(oldestEvent)).toHaveCount(0);

        const loadMoreUrl = await waitForExchangeRequestListRequest(page, async () => {
          await page.getByRole('button', { name: '더보기' }).click();
        });

        expect(loadMoreUrl.searchParams.get('q')).toBe(keyword);
        expect(loadMoreUrl.searchParams.get('page')).toBe('1');
        expect(loadMoreUrl.searchParams.get('size')).toBe('20');
        expect(loadMoreUrl.searchParams.get('sort')).toBe('latest');
        await expect(page.getByText(newestEvent)).toBeVisible();
        await expect(page.getByText(oldestEvent)).toBeVisible({ timeout: 10_000 });
      } finally {
        await context.close();
      }
    } finally {
      await api.dispose();
    }
  });

  test('shows a recoverable error state when the explore list API fails', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: {
        height: 844,
        width: 390,
      },
    });
    let shouldFailListRequests = true;

    try {
      await context.route('**/*', async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        const isListRequest = request.method() === 'GET' && url.pathname.endsWith('/api/exchange-requests');

        if (!isListRequest) {
          await route.continue();
          return;
        }

        if (!shouldFailListRequests) {
          await route.continue();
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

      const page = await context.newPage();
      await page.goto(`${webBaseURL}/explore`);
      await expect(page.getByText('교환글을 불러오지 못했습니다.')).toBeVisible({ timeout: 10_000 });
      await expect(page.getByRole('button', { name: '다시 시도' })).toBeVisible();
      await expect(page.getByTestId('explore-search-input')).toBeVisible();

      shouldFailListRequests = false;
      const retryUrl = await waitForExchangeRequestListRequest(page, async () => {
        await page.getByRole('button', { name: '다시 시도' }).click();
      });

      expect(retryUrl.searchParams.get('page')).toBe('0');
      expect(retryUrl.searchParams.get('size')).toBe('20');
      expect(retryUrl.searchParams.get('sort')).toBe('latest');
      await expect(page.getByText('교환글을 불러오지 못했습니다.')).toHaveCount(0);
    } finally {
      await context.close();
    }
  });
});
