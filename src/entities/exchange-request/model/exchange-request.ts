export type ExchangeStatus = 'OPEN' | 'MATCHED' | 'CANCELLED' | 'EXPIRED';
export type VerificationStatus = 'PENDING' | 'REVIEWED' | 'REJECTED';
export type ExchangeRequestEventType = 'CREATED' | 'CANCELLED' | 'MATCHED' | 'VERIFICATION_UPDATED';
export type ExchangeRequestSortOption = 'latest' | 'eventDateSoon' | 'interest';

export const DEFAULT_EXCHANGE_REQUEST_PAGE = 0;
export const DEFAULT_EXCHANGE_REQUEST_PAGE_SIZE = 20;
export const HOME_EXCHANGE_REQUEST_PAGE_SIZE = 3;
export const DEFAULT_EXCHANGE_REQUEST_SORT: ExchangeRequestSortOption = 'latest';

export interface ExchangeRequestBase {
  id: number;
  ownerId: number;
  eventName: string;
  artistName?: string;
  eventDateTime: string;
  venueSection: string;
  seatRow: string;
  seatNumber: string;
  desiredSection?: string;
  desiredRow?: string;
  status: ExchangeStatus;
  verificationStatus: VerificationStatus;
  wishlistCount: number;
  createdAt: string;
}

export interface ExchangeRequestChatSummary {
  chatRoomCount: number;
  latestChatRoomId?: number | null;
  latestChatUpdatedAt?: string | null;
}

export interface ExchangeRequestSummary extends ExchangeRequestBase {
  chatSummary?: ExchangeRequestChatSummary | null;
  isWishlisted: boolean;
  wishlistId?: number | null;
}

export interface ExchangeRequestDetail extends ExchangeRequestBase {
  isWishlisted: boolean;
  note?: string | null;
  ticketImagePath?: string | null;
  updatedAt: string;
  wishlistId?: number | null;
}

export interface ExchangeRequestListResponse {
  content: ExchangeRequestSummary[];
  hasNext?: boolean;
  page: number;
  size: number;
  totalElements: number;
  totalPages?: number;
}

export interface ExchangeRequestEvent {
  id: number;
  type: ExchangeRequestEventType;
  actorId?: number | null;
  actorNickname?: string | null;
  fromStatus?: ExchangeStatus | null;
  toStatus?: ExchangeStatus | null;
  fromVerificationStatus?: VerificationStatus | null;
  toVerificationStatus?: VerificationStatus | null;
  message: string;
  createdAt: string;
}

export interface ExchangeRequestEventListResponse {
  content: ExchangeRequestEvent[];
}
