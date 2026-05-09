import { apiRequest } from '@/shared/api/client';

import type {
  AdminConcertEventListResponse,
  AdminCreateConcertEventRequest,
  AdminUpdateConcertEventRequest,
  ConcertCalendarMonthResponse,
  ConcertEventResponse,
} from '../model/concert-event';

export async function getConcertCalendarMonth(year: number, month: number): Promise<ConcertCalendarMonthResponse> {
  return apiRequest<ConcertCalendarMonthResponse>(`/concert-calendar?year=${year}&month=${month}`);
}

export async function getConcertEvent(id: number): Promise<ConcertEventResponse> {
  return apiRequest<ConcertEventResponse>(`/concert-events/${id}`);
}

export async function getAdminConcertEvent(accessToken: string, id: number): Promise<ConcertEventResponse> {
  return apiRequest<ConcertEventResponse>(`/admin/concert-events/${id}`, {
    accessToken,
  });
}

export async function listAdminConcertEvents(params: {
  accessToken: string;
  artistName?: string;
  eventName?: string;
  page?: number;
  size?: number;
  status?: string;
  venueName?: string;
  visibility?: string;
}): Promise<AdminConcertEventListResponse> {
  const query = new URLSearchParams();

  if (params.artistName) query.set('artistName', params.artistName);
  if (params.eventName) query.set('eventName', params.eventName);
  if (params.page !== undefined) query.set('page', String(params.page));
  if (params.size !== undefined) query.set('size', String(params.size));
  if (params.status) query.set('status', params.status);
  if (params.venueName) query.set('venueName', params.venueName);
  if (params.visibility) query.set('visibility', params.visibility);

  return apiRequest<AdminConcertEventListResponse>(`/admin/concert-events?${query.toString()}`, {
    accessToken: params.accessToken,
  });
}

export async function createAdminConcertEvent(accessToken: string, request: AdminCreateConcertEventRequest) {
  return apiRequest<ConcertEventResponse>('/admin/concert-events', {
    accessToken,
    body: JSON.stringify(request),
    method: 'POST',
  });
}

export async function updateAdminConcertEvent(accessToken: string, id: number, request: AdminUpdateConcertEventRequest) {
  return apiRequest<ConcertEventResponse>(`/admin/concert-events/${id}`, {
    accessToken,
    body: JSON.stringify(request),
    method: 'PATCH',
  });
}
