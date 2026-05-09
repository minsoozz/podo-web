import { apiRequest } from '@/shared/api/client';

import type {
  ExchangeStatus,
  ExchangeRequestEventListResponse,
  ExchangeRequestSortOption,
  ExchangeRequestDetail,
  ExchangeRequestListResponse,
  ExchangeRequestSummary,
} from '../model/exchange-request';
import {
  DEFAULT_EXCHANGE_REQUEST_PAGE,
  DEFAULT_EXCHANGE_REQUEST_PAGE_SIZE,
  DEFAULT_EXCHANGE_REQUEST_SORT,
} from '../model/exchange-request';

export interface ListExchangeRequestOptions {
  eventDate?: string;
  eventEndDate?: string;
  eventStartDate?: string;
  keyword?: string;
  page?: number;
  size?: number;
  sort?: ExchangeRequestSortOption;
  status?: ExchangeStatus;
  venueSection?: string;
}

function buildExchangeRequestListPath(basePath: string, options: ListExchangeRequestOptions = {}) {
  const searchParams = new URLSearchParams();

  if (options.keyword?.trim()) {
    searchParams.set('q', options.keyword.trim());
  }
  if (options.eventStartDate?.trim()) {
    searchParams.set('eventStartDate', options.eventStartDate.trim());
  } else if (options.eventDate?.trim()) {
    searchParams.set('eventDate', options.eventDate.trim());
  }
  if (options.eventEndDate?.trim()) {
    searchParams.set('eventEndDate', options.eventEndDate.trim());
  }
  if (options.status) {
    searchParams.set('status', options.status);
  }
  if (options.venueSection?.trim()) {
    searchParams.set('venueSection', options.venueSection.trim());
  }
  if (options.page !== undefined) {
    searchParams.set('page', String(options.page));
  }
  if (options.size !== undefined) {
    searchParams.set('size', String(options.size));
  }
  if (options.sort) {
    searchParams.set('sort', options.sort);
  }

  const suffix = searchParams.size > 0 ? `?${searchParams.toString()}` : '';
  return `${basePath}${suffix}`;
}

export function buildExchangeRequestListQuery(options: ListExchangeRequestOptions = {}) {
  const normalizedKeyword = options.keyword?.trim();
  const searchParams = new URLSearchParams();

  if (normalizedKeyword) {
    searchParams.set('q', normalizedKeyword);
  }
  if (options.eventStartDate?.trim()) {
    searchParams.set('eventStartDate', options.eventStartDate.trim());
  } else if (options.eventDate?.trim()) {
    searchParams.set('eventDate', options.eventDate.trim());
  }
  if (options.eventEndDate?.trim()) {
    searchParams.set('eventEndDate', options.eventEndDate.trim());
  }
  if (options.status) {
    searchParams.set('status', options.status);
  }
  if (options.venueSection?.trim()) {
    searchParams.set('venueSection', options.venueSection.trim());
  }

  searchParams.set('page', String(options.page ?? DEFAULT_EXCHANGE_REQUEST_PAGE));
  searchParams.set('size', String(options.size ?? DEFAULT_EXCHANGE_REQUEST_PAGE_SIZE));
  searchParams.set('sort', options.sort ?? DEFAULT_EXCHANGE_REQUEST_SORT);

  return searchParams.toString();
}

export function fetchExchangeRequestList(options: ListExchangeRequestOptions = {}): Promise<ExchangeRequestListResponse> {
  return apiRequest<ExchangeRequestListResponse>(buildExchangeRequestListPath('/exchange-requests', options));
}

export function fetchExchangeRequestListWithSession(
  accessToken: string,
  options: ListExchangeRequestOptions = {},
): Promise<ExchangeRequestListResponse> {
  return apiRequest<ExchangeRequestListResponse>(buildExchangeRequestListPath('/exchange-requests', options), {
    accessToken,
  });
}

export function fetchMyExchangeRequestListWithSession(
  accessToken: string,
  options: ListExchangeRequestOptions = {},
): Promise<ExchangeRequestListResponse> {
  return apiRequest<ExchangeRequestListResponse>(buildExchangeRequestListPath('/exchange-requests/mine', options), {
    accessToken,
  });
}

export async function listExchangeRequests(options: ListExchangeRequestOptions = {}): Promise<ExchangeRequestSummary[]> {
  const response = await fetchExchangeRequestList(options);
  return response.content;
}

export async function listExchangeRequestsWithSession(
  accessToken: string,
  options: ListExchangeRequestOptions = {},
): Promise<ExchangeRequestSummary[]> {
  const response = await fetchExchangeRequestListWithSession(accessToken, options);
  return response.content;
}

export function getExchangeRequestById(id: number): Promise<ExchangeRequestDetail> {
  return apiRequest<ExchangeRequestDetail>(`/exchange-requests/${id}`);
}

export function getExchangeRequestByIdWithSession(id: number, accessToken: string): Promise<ExchangeRequestDetail> {
  return apiRequest<ExchangeRequestDetail>(`/exchange-requests/${id}`, {
    accessToken,
  });
}

export function fetchExchangeRequestEvents(id: number): Promise<ExchangeRequestEventListResponse> {
  return apiRequest<ExchangeRequestEventListResponse>(`/exchange-requests/${id}/events`);
}

interface CreateExchangeRequestPayload {
  artistName?: string;
  desiredRow?: string;
  desiredSection?: string;
  eventDateTime: string;
  eventName: string;
  note?: string;
  seatNumber: string;
  seatRow: string;
  venueSection: string;
}

export function createExchangeRequest(accessToken: string, payload: CreateExchangeRequestPayload): Promise<ExchangeRequestDetail> {
  const formData = new FormData();

  formData.append('eventName', payload.eventName);
  if (payload.artistName) {
    formData.append('artistName', payload.artistName);
  }
  formData.append('eventDateTime', payload.eventDateTime);
  formData.append('venueSection', payload.venueSection);
  formData.append('seatRow', payload.seatRow);
  formData.append('seatNumber', payload.seatNumber);
  if (payload.desiredSection) {
    formData.append('desiredSection', payload.desiredSection);
  }
  if (payload.desiredRow) {
    formData.append('desiredRow', payload.desiredRow);
  }
  if (payload.note) {
    formData.append('note', payload.note);
  }

  return apiRequest<ExchangeRequestDetail>('/exchange-requests', {
    accessToken,
    body: formData,
    method: 'POST',
  });
}

export function cancelExchangeRequest(accessToken: string, id: number): Promise<ExchangeRequestDetail> {
  return apiRequest<ExchangeRequestDetail>(`/exchange-requests/${id}/cancel`, {
    accessToken,
    method: 'POST',
  });
}

export function markExchangeRequestMatched(accessToken: string, id: number): Promise<ExchangeRequestDetail> {
  return apiRequest<ExchangeRequestDetail>(`/exchange-requests/${id}/match`, {
    accessToken,
    method: 'POST',
  });
}
