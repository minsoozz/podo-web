import { useEffect, useState } from 'react';

import type { AuthSession } from '@/entities/auth/model/auth';
import {
  createExchangeWishlist,
  deleteExchangeWishlist,
  listExchangeWishlistPage,
} from '@/entities/exchange-wishlist/api/exchange-wishlist-api';
import type { ExchangeWishlistItem } from '@/entities/exchange-wishlist/model/exchange-wishlist';
import { authenticatedRequestWithRefresh } from '@/features/auth/api/auth-api';
import { getDisplayErrorMessage } from '@/shared/api/client';

interface UseExchangeWishlistOptions {
  clearSession: () => Promise<void>;
  session: AuthSession | null;
  setSession: (session: AuthSession) => Promise<void>;
}

export function useExchangeWishlist({ clearSession, session, setSession }: UseExchangeWishlistOptions) {
  const [items, setItems] = useState<ExchangeWishlistItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [savingRequestId, setSavingRequestId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let active = true;

    async function load() {
      if (!session) {
        setItems([]);
        setTotalCount(0);
        setError(null);
        return;
      }

      setLoading(true);

      try {
        const wishlistPage = await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
          listExchangeWishlistPage(accessToken), clearSession,
        );

        if (active) {
          setItems(wishlistPage.content);
          setTotalCount(wishlistPage.totalElements);
          setError(null);
        }
      } catch (loadError) {
        if (active) {
          setError(getDisplayErrorMessage(loadError, '위시리스트를 불러오지 못했습니다.', {
            forbidden: '위시리스트를 불러올 수 없습니다. 다시 로그인한 뒤 시도해 주세요.',
          }));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [clearSession, reloadNonce, session, setSession]);

  const toggle = async (exchangeRequestId: number) => {
    if (!session) {
      return {
        wishlisted: false,
      };
    }

    setSavingRequestId(exchangeRequestId);
    setError(null);

    try {
      const existingItem = items.find((item) => item.exchangeRequest.id === exchangeRequestId);

      if (existingItem) {
        await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
          deleteExchangeWishlist(accessToken, existingItem.id), clearSession,
        );
        setItems((current) => current.filter((item) => item.id !== existingItem.id));
        setTotalCount((current) => Math.max(0, current - 1));
        return {
          wishlisted: false,
        };
      }

      const createdItem = await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
        createExchangeWishlist(accessToken, exchangeRequestId), clearSession,
      );
      setItems((current) => [createdItem, ...current]);
      setTotalCount((current) => current + 1);
      return {
        wishlisted: true,
      };
    } catch (saveError) {
      setError(getDisplayErrorMessage(saveError, '위시리스트를 변경하지 못했습니다.', {
        forbidden: '위시리스트를 변경할 수 없습니다. 다시 로그인한 뒤 시도해 주세요.',
      }));
      throw saveError;
    } finally {
      setSavingRequestId(null);
    }
  };

  const remove = async (wishlistId: number) => {
    if (!session) {
      return;
    }

    const targetItem = items.find((item) => item.id === wishlistId);
    if (!targetItem) {
      return;
    }

    setSavingRequestId(targetItem.exchangeRequest.id);
    setError(null);

    try {
      await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
        deleteExchangeWishlist(accessToken, wishlistId), clearSession,
      );
      setItems((current) => current.filter((item) => item.id !== wishlistId));
      setTotalCount((current) => Math.max(0, current - 1));
    } catch (removeError) {
      setError(getDisplayErrorMessage(removeError, '위시리스트를 삭제하지 못했습니다.', {
        forbidden: '위시리스트를 삭제할 수 없습니다. 다시 로그인한 뒤 시도해 주세요.',
      }));
      throw removeError;
    } finally {
      setSavingRequestId(null);
    }
  };

  return {
    count: totalCount,
    error,
    isLoading: loading,
    isWishlisted: (exchangeRequestId: number) => items.some((item) => item.exchangeRequest.id === exchangeRequestId),
    items,
    remove,
    reload: () => setReloadNonce((current) => current + 1),
    savingRequestId,
    toggle,
  };
}
