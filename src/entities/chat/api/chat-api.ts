import { apiRequest } from '@/shared/api/client';

import type {
  ChatMessageListResponse,
  ChatRoomListResponse,
  ChatRoomOpenResponse,
} from '../model/chat';

export function openChatRoom(exchangeRequestId: number, accessToken: string): Promise<ChatRoomOpenResponse> {
  return apiRequest<ChatRoomOpenResponse>(`/exchange-requests/${exchangeRequestId}/chat-room`, {
    accessToken,
    method: 'POST',
  });
}

export function listChatRooms(
  accessToken: string,
  options: { page?: number; size?: number } = {},
): Promise<ChatRoomListResponse> {
  const searchParams = new URLSearchParams();

  if (options.page !== undefined) {
    searchParams.set('page', String(options.page));
  }
  if (options.size !== undefined) {
    searchParams.set('size', String(options.size));
  }

  const suffix = searchParams.size > 0 ? `?${searchParams.toString()}` : '';

  return apiRequest<ChatRoomListResponse>(`/chat-rooms${suffix}`, {
    accessToken,
  });
}

export function getChatRoom(roomId: number, accessToken: string): Promise<ChatRoom> {
  return apiRequest<ChatRoom>(`/chat-rooms/${roomId}`, {
    accessToken,
  });
}

export function listChatMessages(
  roomId: number,
  accessToken: string,
  options: { afterMessageId?: number; beforeMessageId?: number; size?: number } = {},
): Promise<ChatMessageListResponse> {
  const searchParams = new URLSearchParams();

  if (options.afterMessageId) {
    searchParams.set('afterMessageId', String(options.afterMessageId));
  }

  if (options.beforeMessageId) {
    searchParams.set('beforeMessageId', String(options.beforeMessageId));
  }

  if (options.size) {
    searchParams.set('size', String(options.size));
  }

  const suffix = searchParams.size > 0 ? `?${searchParams.toString()}` : '';

  return apiRequest<ChatMessageListResponse>(`/chat-rooms/${roomId}/messages${suffix}`, {
    accessToken,
  });
}

export function closeChatRoom(roomId: number, accessToken: string): Promise<ChatRoom> {
  return apiRequest<ChatRoom>(`/chat-rooms/${roomId}/close`, {
    accessToken,
    method: 'POST',
  });
}

export function markChatRoomRead(roomId: number, accessToken: string): Promise<ChatRoom> {
  return apiRequest<ChatRoom>(`/chat-rooms/${roomId}/read`, {
    accessToken,
    method: 'POST',
  });
}
