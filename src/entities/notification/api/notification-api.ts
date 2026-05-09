import { apiRequest } from '@/shared/api/client';

import type { AppNotification, AppNotificationListResponse } from '../model/notification';

export function fetchNotifications(accessToken: string, page = 0, size = 20): Promise<AppNotificationListResponse> {
  const params = new URLSearchParams({
    page: String(page),
    size: String(size),
  });
  return apiRequest<AppNotificationListResponse>(`/notifications?${params.toString()}`, {
    accessToken,
  });
}

export function markNotificationRead(accessToken: string, id: number): Promise<AppNotification> {
  return apiRequest<AppNotification>(`/notifications/${id}/read`, {
    accessToken,
    method: 'PATCH',
  });
}

export function markAllNotificationsRead(accessToken: string): Promise<void> {
  return apiRequest<void>('/notifications/read-all', {
    accessToken,
    method: 'PATCH',
  });
}
