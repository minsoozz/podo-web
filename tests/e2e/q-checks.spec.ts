import { expect, request, test, type APIRequestContext } from '@playwright/test';

import { uniquePhoneNumber } from './support/e2e-data';

interface AuthSession {
  accessToken: string;
  user: {
    id: number;
    role: string;
  };
}

interface ExchangeRequestSummary {
  id: number;
  isWishlisted: boolean;
  wishlistId: number | null;
}

interface ExchangeRequestListResponse {
  content: ExchangeRequestSummary[];
}

interface ExchangeWishlistResponse {
  id: number;
  exchangeRequest: ExchangeRequestSummary;
}

interface ExchangeWishlistListResponse {
  content: ExchangeWishlistResponse[];
}

interface ConcertCalendarResponse {
  days: {
    date: string;
    events: {
      eventName: string;
      status: string;
    }[];
  }[];
}

const rawApiBaseURL = process.env.E2E_API_BASE_URL ?? 'http://localhost:8080/api';
const apiBaseURL = rawApiBaseURL.endsWith('/') ? rawApiBaseURL : `${rawApiBaseURL}/`;
const adminPhoneNumber = process.env.E2E_ADMIN_PHONE_NUMBER ?? '01012341234';
const adminPassword = process.env.E2E_ADMIN_PASSWORD ?? '1234';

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

async function login(api: APIRequestContext, phoneNumber: string, password: string): Promise<AuthSession> {
  const response = await api.post('auth/login', {
    data: {
      phoneNumber,
      password,
    },
  });

  expect(response.status()).toBe(200);
  return response.json();
}

async function firstExchangeRequest(api: APIRequestContext): Promise<ExchangeRequestSummary> {
  const response = await api.get('exchange-requests');
  expect(response.status()).toBe(200);

  const body = (await response.json()) as ExchangeRequestListResponse;
  expect(body.content.length).toBeGreaterThan(0);
  return body.content[0];
}

test.describe('Q1 public/protected boundary', () => {
  test('allows public reads and protects wishlist mutations', async ({ request: api }) => {
    const listResponse = await api.get('exchange-requests');
    expect(listResponse.status()).toBe(200);

    const listBody = (await listResponse.json()) as ExchangeRequestListResponse;
    expect(listBody.content.length).toBeGreaterThan(0);

    const detailResponse = await api.get(`exchange-requests/${listBody.content[0].id}`);
    expect(detailResponse.status()).toBe(200);

    const missingResponse = await api.get('exchange-requests/999999999');
    expect(missingResponse.status()).toBe(404);

    const calendarResponse = await api.get('concert-calendar?year=2026&month=4');
    expect(calendarResponse.status()).toBe(200);

    const protectedResponse = await api.post('exchange-request-wishlists', {
      data: {
        exchangeRequestId: listBody.content[0].id,
      },
    });
    expect(protectedResponse.status()).toBe(401);
  });
});

test.describe('Q2 wishlist synchronization contract', () => {
  test('keeps create/list/detail/delete state consistent for the authenticated member', async ({ request: api }) => {
    const member = await registerMember(api, 'e2e-wishlist-owner');
    const otherMember = await registerMember(api, 'e2e-wishlist-other');
    const target = await firstExchangeRequest(api);

    const createResponse = await api.post('exchange-request-wishlists', {
      headers: {
        Authorization: `Bearer ${member.accessToken}`,
      },
      data: {
        exchangeRequestId: target.id,
      },
    });
    expect(createResponse.status()).toBe(201);

    const created = (await createResponse.json()) as ExchangeWishlistResponse;
    expect(created.exchangeRequest.id).toBe(target.id);

    const duplicateResponse = await api.post('exchange-request-wishlists', {
      headers: {
        Authorization: `Bearer ${member.accessToken}`,
      },
      data: {
        exchangeRequestId: target.id,
      },
    });
    expect(duplicateResponse.status()).toBe(400);

    const listResponse = await api.get('exchange-request-wishlists', {
      headers: {
        Authorization: `Bearer ${member.accessToken}`,
      },
    });
    expect(listResponse.status()).toBe(200);

    const wishlist = (await listResponse.json()) as ExchangeWishlistListResponse;
    expect(wishlist.content.some((item) => item.id === created.id)).toBeTruthy();

    const authedListResponse = await api.get('exchange-requests', {
      headers: {
        Authorization: `Bearer ${member.accessToken}`,
      },
    });
    const authedList = (await authedListResponse.json()) as ExchangeRequestListResponse;
    const listedTarget = authedList.content.find((item) => item.id === target.id);
    expect(listedTarget?.isWishlisted).toBe(true);
    expect(listedTarget?.wishlistId).toBe(created.id);

    const authedDetailResponse = await api.get(`exchange-requests/${target.id}`, {
      headers: {
        Authorization: `Bearer ${member.accessToken}`,
      },
    });
    const authedDetail = (await authedDetailResponse.json()) as ExchangeRequestSummary;
    expect(authedDetail.isWishlisted).toBe(true);
    expect(authedDetail.wishlistId).toBe(created.id);

    const forbiddenDeleteResponse = await api.delete(`exchange-request-wishlists/${created.id}`, {
      headers: {
        Authorization: `Bearer ${otherMember.accessToken}`,
      },
    });
    expect(forbiddenDeleteResponse.status()).toBe(403);

    const missingDeleteResponse = await api.delete('exchange-request-wishlists/999999999', {
      headers: {
        Authorization: `Bearer ${member.accessToken}`,
      },
    });
    expect(missingDeleteResponse.status()).toBe(404);

    const deleteResponse = await api.delete(`exchange-request-wishlists/${created.id}`, {
      headers: {
        Authorization: `Bearer ${member.accessToken}`,
      },
    });
    expect(deleteResponse.status()).toBe(204);

    const afterDeleteResponse = await api.get('exchange-requests', {
      headers: {
        Authorization: `Bearer ${member.accessToken}`,
      },
    });
    const afterDeleteList = (await afterDeleteResponse.json()) as ExchangeRequestListResponse;
    const afterDeleteTarget = afterDeleteList.content.find((item) => item.id === target.id);
    expect(afterDeleteTarget?.isWishlisted).toBe(false);
    expect(afterDeleteTarget?.wishlistId).toBeNull();
  });
});

test.describe('Q3 public concert calendar', () => {
  test('publishes an admin-created concert event to the anonymous monthly calendar', async () => {
    const api = await request.newContext({
      baseURL: apiBaseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
      },
    });

    try {
      const admin = await login(api, adminPhoneNumber, adminPassword);
      expect(admin.user.role).toBe('ADMIN');

      const uniqueEventName = `E2E Calendar Concert ${Date.now()}`;
      const createResponse = await api.post('admin/concert-events', {
        headers: {
          Authorization: `Bearer ${admin.accessToken}`,
        },
        data: {
          artistName: 'E2E Artist',
          eventName: uniqueEventName,
          venueName: 'E2E Hall',
          eventDateTime: '2026-04-22T19:30:00',
          timezone: 'Asia/Seoul',
          posterImageUrl: null,
          reservationOpenAt: null,
          bookingUrl: null,
          description: null,
          sourceLink: null,
          status: 'SCHEDULED',
          visibility: 'PUBLISHED',
        },
      });
      expect(createResponse.status()).toBe(201);

      const anonymousApi = await request.newContext({
        baseURL: apiBaseURL,
        extraHTTPHeaders: {
          Accept: 'application/json',
        },
      });

      try {
        const calendarResponse = await anonymousApi.get('concert-calendar?year=2026&month=4');
        expect(calendarResponse.status()).toBe(200);

        const calendar = (await calendarResponse.json()) as ConcertCalendarResponse;
        const targetDay = calendar.days.find((day) => day.date === '2026-04-22');
        expect(targetDay?.events.some((event) => event.eventName === uniqueEventName && event.status === 'SCHEDULED')).toBe(true);
      } finally {
        await anonymousApi.dispose();
      }
    } finally {
      await api.dispose();
    }
  });
});
