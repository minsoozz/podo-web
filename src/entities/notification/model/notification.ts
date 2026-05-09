export type AppNotificationType = 'KEYWORD_MATCH' | 'CHAT_MESSAGE';

export interface AppNotification {
  id: number;
  type: AppNotificationType;
  title: string;
  body: string;
  relatedExchangeRequestId?: number | null;
  relatedChatRoomId?: number | null;
  readAt?: string | null;
  createdAt: string;
  isRead: boolean;
}

export interface AppNotificationListResponse {
  content: AppNotification[];
  hasNext: boolean;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  unreadCount: number;
}
