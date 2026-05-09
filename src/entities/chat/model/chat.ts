export type ChatRoomStatus = 'ACTIVE' | 'READ_ONLY' | 'CLOSED';
export type ChatMessageType = 'TEXT' | 'SYSTEM';

export interface ChatUserSummary {
  id: number;
  nickname: string;
}

export interface ChatExchangeRequestSummary {
  id: number;
  eventName: string;
  artistName?: string | null;
  eventDateTime: string;
  venueSection: string;
  seatRow: string;
  seatNumber: string;
}

export interface ChatRoom {
  id: number;
  exchangeRequest: ChatExchangeRequestSummary;
  status: ChatRoomStatus;
  canSendMessages: boolean;
  counterpart: ChatUserSummary;
  lastMessagePreview?: string | null;
  lastMessageAt?: string | null;
  unreadCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ChatRoomStatusChanged {
  roomId: number;
  status: ChatRoomStatus;
  canSendMessages: boolean;
  lastMessagePreview?: string | null;
  lastMessageAt?: string | null;
  updatedAt: string;
  reason: string;
}

export interface ChatMessage {
  id: number;
  roomId: number;
  clientMessageId?: string | null;
  type: ChatMessageType;
  content: string;
  sender: ChatUserSummary;
  sentAt: string;
}

export interface ChatRoomListResponse {
  content: ChatRoom[];
  page: number;
  size: number;
  hasNext: boolean;
}

export interface ChatRoomOpenResponse {
  room: ChatRoom;
  created: boolean;
}

export interface ChatMessageListResponse {
  content: ChatMessage[];
  nextCursor?: number | null;
}

export interface ChatSendMessageRequest {
  clientMessageId?: string;
  content: string;
}
