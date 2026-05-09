import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  listExchangeRequests,
  listExchangeRequestsWithSession,
} from '@/entities/exchange-request/api/exchange-request-api';
import {
  DEFAULT_EXCHANGE_REQUEST_PAGE,
  DEFAULT_EXCHANGE_REQUEST_SORT,
  HOME_EXCHANGE_REQUEST_PAGE_SIZE,
  type ExchangeRequestSummary,
} from '@/entities/exchange-request/model/exchange-request';
import type { AuthSession } from '@/entities/auth/model/auth';
import { createExchangeWishlist, deleteExchangeWishlist } from '@/entities/exchange-wishlist/api/exchange-wishlist-api';
import { authenticatedRequestWithRefresh } from '@/features/auth/api/auth-api';
import { useAuth } from '@/features/auth/providers/auth-provider';
import { WishlistToggleButton } from '@/features/exchange-wishlist/components/wishlist-toggle-button';
import { getDisplayErrorMessage } from '@/shared/api/client';
import { appRoutes, withReturnTo } from '@/shared/config/routes';
import { theme } from '@/shared/config/theme';
import { formatKoreanDateTime } from '@/shared/lib/display-labels';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { LoadingState } from '@/shared/ui/loading-state';
import { StatusStateCard } from '@/shared/ui/status-state-card';
import { TabPage } from '@/shared/ui/tab-page';

export default function HomeScreen() {
  const { clearSession, isHydrated, isLoggedIn, session, setSession } = useAuth();
  const [requests, setRequests] = useState<ExchangeRequestSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryIndex, setRetryIndex] = useState(0);
  const [savingRequestId, setSavingRequestId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const savingRequestIdsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    let active = true;

    async function load() {
      if (!isHydrated) {
        return;
      }

      setLoading(true);
      setError(null);
      setActionError(null);

      try {
        const listOptions = {
          page: DEFAULT_EXCHANGE_REQUEST_PAGE,
          size: HOME_EXCHANGE_REQUEST_PAGE_SIZE,
          sort: DEFAULT_EXCHANGE_REQUEST_SORT,
        };
        const result = session
          ? await authenticatedRequestWithRefresh(
              session,
              setSession,
              (accessToken) => listExchangeRequestsWithSession(accessToken, listOptions),
              clearSession,
            )
          : await listExchangeRequests(listOptions);

        if (active) {
          setRequests(result);
        }
      } catch (loadError) {
        if (active) {
          setError(getDisplayErrorMessage(loadError, '최근 교환글을 불러오지 못했습니다.'));
          setRequests([]);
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
  }, [clearSession, isHydrated, retryIndex, session, setSession]);

  const featuredRequests = useMemo(() => requests.slice(0, 3), [requests]);
  const homeReturnRoute = appRoutes.home;

  const updateRequestWishlistState = (
    exchangeRequestId: number,
    updater: (current: ExchangeRequestSummary) => ExchangeRequestSummary,
  ) => {
    setRequests((current) => current.map((request) => (request.id === exchangeRequestId ? updater(request) : request)));
  };

  const createWishlist = async (currentRequest: ExchangeRequestSummary, currentSession: AuthSession) => {
    const createdItem = await authenticatedRequestWithRefresh(
      currentSession,
      setSession,
      (accessToken) => createExchangeWishlist(accessToken, currentRequest.id),
      clearSession,
    );

    updateRequestWishlistState(currentRequest.id, (request) => ({
      ...request,
      isWishlisted: true,
      wishlistCount: createdItem.exchangeRequest.wishlistCount,
      wishlistId: createdItem.id,
    }));
  };

  const removeWishlist = async (currentRequest: ExchangeRequestSummary, currentSession: AuthSession) => {
    if (currentRequest.wishlistId == null) {
      throw new Error('wishlistId is missing for a wishlisted exchange request.');
    }

    await authenticatedRequestWithRefresh(
      currentSession,
      setSession,
      (accessToken) => deleteExchangeWishlist(accessToken, currentRequest.wishlistId as number),
      clearSession,
    );

    updateRequestWishlistState(currentRequest.id, (request) => ({
      ...request,
      isWishlisted: false,
      wishlistCount: Math.max(0, request.wishlistCount - 1),
      wishlistId: null,
    }));
  };

  const toggleWishlist = async (currentRequest: ExchangeRequestSummary) => {
    if (!isLoggedIn || !session) {
      router.push(withReturnTo(appRoutes.authLogin, homeReturnRoute));
      return;
    }

    if (savingRequestIdsRef.current.has(currentRequest.id)) {
      return;
    }

    savingRequestIdsRef.current.add(currentRequest.id);
    setSavingRequestId(currentRequest.id);
    setActionError(null);

    try {
      if (currentRequest.isWishlisted) {
        await removeWishlist(currentRequest, session);
      } else {
        await createWishlist(currentRequest, session);
      }
    } catch (saveError) {
      setActionError(
        getDisplayErrorMessage(saveError, '위시리스트를 변경하지 못했습니다.', {
          forbidden: '위시리스트를 변경할 수 없습니다. 다시 로그인한 뒤 시도해 주세요.',
        }),
      );
    } finally {
      savingRequestIdsRef.current.delete(currentRequest.id);
      setSavingRequestId(null);
    }
  };

  return (
    <TabPage active="home" contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <View style={styles.heroCopy}>
          <View style={styles.brandRow}>
            <Text style={styles.brand}>PODO</Text>
            <Text style={styles.brandMeta}>콘서트 좌석 교환</Text>
          </View>
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>최근 교환글</Text>
      </View>

      {loading ? <LoadingState message="최근 교환글을 불러오는 중입니다." style={styles.helperText} /> : null}

      {error ? (
        <StatusStateCard
          description={error}
          footer={
            <>
              <Button onPress={() => setRetryIndex((current) => current + 1)} text="다시 시도" />
              <Button onPress={() => router.replace(appRoutes.explore)} text="탐색으로 이동" variant="secondary" />
            </>
          }
          title="최근 교환글을 불러오지 못했습니다."
          tone="error"
        />
      ) : null}

      {!loading && !error && featuredRequests.length === 0 ? (
        <StatusStateCard
          description="새 교환글이 올라오면 여기에 표시됩니다."
          footer={<Button onPress={() => router.replace(appRoutes.explore)} text="둘러보기" />}
          title="아직 등록된 교환글이 없습니다."
        />
      ) : null}

      {actionError ? <Text style={styles.actionError}>{actionError}</Text> : null}

      <View style={styles.requestList}>
        {featuredRequests.map((request) => (
          <Card key={request.id} style={styles.requestCard}>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(`/exchange-requests/${request.id}`)}
              style={({ pressed }) => [styles.requestCardBody, pressed ? styles.requestCardBodyPressed : null]}
            >
              <Text numberOfLines={2} style={styles.requestTitle}>{request.eventName}</Text>
              <Text numberOfLines={1} style={styles.requestMeta}>
                {request.artistName ?? '아티스트 미입력'} · {formatKoreanDateTime(request.eventDateTime)}
              </Text>
              <View style={styles.seatRows}>
                <SeatRow label="보유" value={`${request.venueSection} / ${request.seatRow} / ${request.seatNumber}`} />
                <SeatRow label="희망" value={`${request.desiredSection ?? '미입력'} / ${request.desiredRow ?? '미입력'}`} />
              </View>
            </Pressable>
            <View style={styles.wishlistAction}>
              <WishlistToggleButton
                active={request.isWishlisted}
                compact
                count={request.wishlistCount}
                loading={savingRequestId === request.id}
                onPress={() => void toggleWishlist(request)}
                title={!isLoggedIn ? '로그인 후 관심 목록에 추가' : request.isWishlisted ? '관심 목록에서 제거' : '관심 목록에 추가'}
              />
            </View>
          </Card>
        ))}
      </View>
    </TabPage>
  );
}

function SeatRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.seatRow}>
      <Text style={styles.seatLabel}>{label}</Text>
      <Text numberOfLines={1} style={styles.seatValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  actionError: {
    color: theme.colors.errorContainer,
    fontSize: 13,
    lineHeight: 19,
  },
  brand: {
    color: theme.colors.text,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -1.1,
    lineHeight: 32,
  },
  brandMeta: {
    color: theme.colors.textMuted,
    fontSize: 13,
    fontWeight: '500',
    letterSpacing: -0.2,
    lineHeight: 18,
  },
  brandRow: {
    alignItems: 'baseline',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  content: {
    gap: 14,
    paddingBottom: 110,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  helperText: {
    color: theme.colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  hero: {
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    padding: 12,
  },
  heroCopy: {
    gap: 0,
  },
  requestCard: {
    position: 'relative',
    padding: 16,
  },
  requestCardBody: {
    gap: 8,
    paddingRight: 42,
  },
  requestCardBodyPressed: {
    opacity: 0.92,
  },
  requestList: {
    gap: 12,
  },
  requestMeta: {
    color: theme.colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  requestTitle: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
  },
  seatLabel: {
    color: theme.colors.primary,
    fontSize: 11,
    fontWeight: '600',
    minWidth: 34,
  },
  seatRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  seatRows: {
    gap: 6,
    paddingTop: 4,
  },
  seatValue: {
    color: theme.colors.text,
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  sectionHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 23,
  },
  wishlistAction: {
    position: 'absolute',
    right: 14,
    top: 14,
  },
});
