import { apiRequest } from '@/shared/api/client';

import type { CreateSupportTicketRequest, SupportTicket, SupportTicketListResponse, SupportTicketStatus } from '../model/support-ticket';

export function createSupportTicket(
  request: CreateSupportTicketRequest,
  accessToken?: string,
): Promise<SupportTicket> {
  return apiRequest<SupportTicket>('/support/tickets', {
    accessToken,
    body: JSON.stringify(request),
    method: 'POST',
  });
}

export function fetchMySupportTickets(accessToken: string, page = 0, size = 5): Promise<SupportTicketListResponse> {
  const params = new URLSearchParams({
    page: String(page),
    size: String(size),
  });
  return apiRequest<SupportTicketListResponse>(`/support/tickets/mine?${params.toString()}`, {
    accessToken,
  });
}

export function fetchAdminSupportTickets(
  accessToken: string,
  options: { page?: number; size?: number; status?: SupportTicketStatus } = {},
): Promise<SupportTicketListResponse> {
  const params = new URLSearchParams({
    page: String(options.page ?? 0),
    size: String(options.size ?? 20),
  });
  if (options.status) {
    params.set('status', options.status);
  }

  return apiRequest<SupportTicketListResponse>(`/admin/support/tickets?${params.toString()}`, {
    accessToken,
  });
}

export function resolveAdminSupportTicket(accessToken: string, id: number): Promise<SupportTicket> {
  return apiRequest<SupportTicket>(`/admin/support/tickets/${id}/resolve`, {
    accessToken,
    method: 'PATCH',
  });
}
