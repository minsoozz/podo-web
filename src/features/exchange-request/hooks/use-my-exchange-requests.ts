import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  cancelExchangeRequest,
  fetchMyExchangeRequestListWithSession,
  markExchangeRequestMatched,
  type ListExchangeRequestOptions,
} from '@/entities/exchange-request/api/exchange-request-api';
import {
  DEFAULT_EXCHANGE_REQUEST_PAGE,
  DEFAULT_EXCHANGE_REQUEST_PAGE_SIZE,
  DEFAULT_EXCHANGE_REQUEST_SORT,
  type ExchangeRequestSummary,
} from '@/entities/exchange-request/model/exchange-request';
import type { AuthSession } from '@/entities/auth/model/auth';
import { authenticatedRequestWithRefresh } from '@/features/auth/api/auth-api';
import { getDisplayErrorMessage } from '@/shared/api/client';

const myExchangeListOptions: ListExchangeRequestOptions = {
  page: DEFAULT_EXCHANGE_REQUEST_PAGE,
  size: DEFAULT_EXCHANGE_REQUEST_PAGE_SIZE,
  sort: DEFAULT_EXCHANGE_REQUEST_SORT,
};

type MyExchangeScreenState = 'ready' | 'empty' | 'error';

export function useMyExchangeRequests({
  enabled,
  clearSession,
  session,
  setSession,
}: {
  enabled: boolean;
  clearSession: () => Promise<void>;
  session: AuthSession | null;
  setSession: (session: AuthSession) => Promise<void>;
}) {
  const [items, setItems] = useState<ExchangeRequestSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [matchingId, setMatchingId] = useState<number | null>(null);
  const [screenState, setScreenState] = useState<MyExchangeScreenState>('ready');
  const [reloadNonce, setReloadNonce] = useState(0);
  const didSkipInitialFocus = useRef(false);

  const reload = useCallback(() => {
    setReloadNonce((current) => current + 1);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!didSkipInitialFocus.current) {
        didSkipInitialFocus.current = true;
        return undefined;
      }

      reload();
      return undefined;
    }, [reload]),
  );

  useEffect(() => {
    if (!enabled || !session) {
      return;
    }

    let active = true;

    async function load() {
      setLoading(true);
      setError(null);
      setActionError(null);
      setScreenState('ready');

      try {
        const result = await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
          fetchMyExchangeRequestListWithSession(accessToken, myExchangeListOptions), clearSession,
        );

        if (!active) {
          return;
        }

        setItems(result.content);
        setScreenState(result.content.length === 0 ? 'empty' : 'ready');
      } catch (loadError) {
        if (!active) {
          return;
        }

        setItems([]);
        setError(getDisplayErrorMessage(loadError, '내 교환 내역을 불러오지 못했습니다.', {
          forbidden: '내가 작성한 교환글을 조회할 수 없습니다. 다시 로그인한 뒤 시도해 주세요.',
        }));
        setScreenState('error');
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
  }, [clearSession, enabled, reloadNonce, session, setSession]);

  const cancelRequest = useCallback(async (request: ExchangeRequestSummary) => {
    if (!session || cancellingId !== null || matchingId !== null || request.status !== 'OPEN') {
      return;
    }

    setCancellingId(request.id);
    setActionError(null);
    setActionNotice(null);

    try {
      const cancelled = await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
        cancelExchangeRequest(accessToken, request.id), clearSession,
      );

      setItems((current) => current.map((item) => (
        item.id === request.id
          ? {
            ...item,
            status: cancelled.status,
            verificationStatus: cancelled.verificationStatus,
          }
          : item
      )));
      setActionNotice(`${request.eventName} 교환글을 취소했습니다.`);
    } catch (cancelError) {
      setActionError(getDisplayErrorMessage(cancelError, '교환글을 취소하지 못했습니다.', {
        forbidden: '내가 작성한 교환글만 취소할 수 있습니다.',
        notFound: '교환글을 찾을 수 없습니다.',
      }));
    } finally {
      setCancellingId(null);
    }
  }, [cancellingId, clearSession, matchingId, session, setSession]);

  const markMatched = useCallback(async (request: ExchangeRequestSummary) => {
    if (!session || cancellingId !== null || matchingId !== null || request.status !== 'OPEN') {
      return;
    }

    setMatchingId(request.id);
    setActionError(null);
    setActionNotice(null);

    try {
      const matched = await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
        markExchangeRequestMatched(accessToken, request.id), clearSession,
      );

      setItems((current) => current.map((item) => (
        item.id === request.id
          ? {
            ...item,
            status: matched.status,
            verificationStatus: matched.verificationStatus,
          }
          : item
      )));
      setActionNotice(`${request.eventName} 교환을 완료 처리했습니다.`);
    } catch (matchError) {
      setActionError(getDisplayErrorMessage(matchError, '교환을 완료 처리하지 못했습니다.', {
        forbidden: '내가 작성한 교환글만 완료 처리할 수 있습니다.',
        notFound: '교환글을 찾을 수 없습니다.',
      }));
    } finally {
      setMatchingId(null);
    }
  }, [cancellingId, clearSession, matchingId, session, setSession]);

  return {
    actionError,
    actionNotice,
    cancelRequest,
    cancellingId,
    error,
    items,
    loading,
    markMatched,
    matchingId,
    reload,
    screenState,
  };
}
