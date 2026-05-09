import type { ExchangeRequestSummary } from '@/entities/exchange-request/model/exchange-request';

export interface ExchangeWishlistItem {
  createdAt: string;
  id: number;
  userId: number;
  exchangeRequest: ExchangeRequestSummary;
  wishlistedAt: string;
}

export interface ExchangeWishlistListResponse {
  content: ExchangeWishlistItem[];
  page: number;
  size: number;
  totalElements: number;
}
