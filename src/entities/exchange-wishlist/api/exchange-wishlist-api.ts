import { apiRequest } from '@/shared/api/client';

import type { ExchangeWishlistItem, ExchangeWishlistListResponse } from '../model/exchange-wishlist';

export async function listExchangeWishlistPage(accessToken: string, page = 0, size = 20): Promise<ExchangeWishlistListResponse> {
  const searchParams = new URLSearchParams({
    page: String(page),
    size: String(size),
  });
  return apiRequest<ExchangeWishlistListResponse>(`/exchange-request-wishlists?${searchParams.toString()}`, {
    accessToken,
  });
}

export async function listExchangeWishlists(accessToken: string, page = 0, size = 20): Promise<ExchangeWishlistItem[]> {
  const response = await listExchangeWishlistPage(accessToken, page, size);
  return response.content;
}

export function createExchangeWishlist(accessToken: string, exchangeRequestId: number): Promise<ExchangeWishlistItem> {
  return apiRequest<ExchangeWishlistItem>('/exchange-request-wishlists', {
    accessToken,
    body: JSON.stringify({ exchangeRequestId }),
    method: 'POST',
  });
}

export function deleteExchangeWishlist(accessToken: string, wishlistId: number): Promise<void> {
  return apiRequest<void>(`/exchange-request-wishlists/${wishlistId}`, {
    accessToken,
    method: 'DELETE',
  });
}
