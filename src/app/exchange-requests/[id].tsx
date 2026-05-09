import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { openChatRoom } from '@/entities/chat/api/chat-api';
import {
  cancelExchangeRequest,
  getExchangeRequestById,
  getExchangeRequestByIdWithSession,
  markExchangeRequestMatched,
} from '@/entities/exchange-request/api/exchange-request-api';
import type { ExchangeRequestDetail } from '@/entities/exchange-request/model/exchange-request';
import { createExchangeWishlist, deleteExchangeWishlist } from '@/entities/exchange-wishlist/api/exchange-wishlist-api';
import { authenticatedRequestWithRefresh } from '@/features/auth/api/auth-api';
import { WishlistToggleButton } from '@/features/exchange-wishlist/components/wishlist-toggle-button';
import { useAuth } from '@/features/auth/providers/auth-provider';
import { ExchangeRequestCard } from '@/features/exchange-request/components/exchange-request-card';
import { ApiRequestError, getDisplayErrorMessage } from '@/shared/api/client';
import { appRoutes, withReturnTo } from '@/shared/config/routes';
import { theme } from '@/shared/config/theme';
import { getExchangeChatBlockedReason, getExchangeStatusLabel } from '@/shared/lib/display-labels';
import { navigateBackOrReplace } from '@/shared/lib/navigation';
import { Card } from '@/shared/ui/card';
import { Button } from '@/shared/ui/button';
import { LoadingState } from '@/shared/ui/loading-state';
import { Screen } from '@/shared/ui/screen';
import { ScreenHeader } from '@/shared/ui/screen-header';
import { StatusStateCard } from '@/shared/ui/status-state-card';

export default function ExchangeRequestDetailScreen() {
  const { clearSession, isHydrated, isLoggedIn, session, setSession } = useAuth();
  const params = useLocalSearchParams<{ id: string }>();
  const requestId = Number(params.id);
  const [request, setRequest] = useState<ExchangeRequestDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatOpening, setChatOpening] = useState(false);
  const [wishlistError, setWishlistError] = useState<string | null>(null);
  const [wishlistNotice, setWishlistNotice] = useState<string | null>(null);
  const [wishlistSaving, setWishlistSaving] = useState(false);
  const [ownerActionError, setOwnerActionError] = useState<string | null>(null);
  const [ownerActionNotice, setOwnerActionNotice] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [matching, setMatching] = useState(false);
  const wishlistSavingRef = useRef(false);

  useEffect(() => {
    let active = true;

    async function load() {
    setLoading(true);
    setError(null);
    setWishlistError(null);
    setWishlistNotice(null);
    setOwnerActionError(null);
    setOwnerActionNotice(null);
    setChatError(null);

      try {
        const result = session
          ? await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
            getExchangeRequestByIdWithSession(requestId, accessToken), clearSession,
          )
          : await getExchangeRequestById(requestId);
        if (active) {
          setRequest(result);
        }
      } catch (loadError) {
        if (active) {
          setRequest(null);
          setError(getDisplayErrorMessage(loadError, '교환글을 불러오지 못했습니다.', {
            forbidden: '이 교환글을 볼 수 없습니다.',
            notFound: '교환글을 찾을 수 없습니다.',
          }));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    if (!Number.isNaN(requestId)) {
      void load();
    } else {
      setRequest(null);
      setLoading(false);
    }

    return () => {
      active = false;
    };
  }, [clearSession, requestId, session, setSession]);

  const wishlisted = request?.isWishlisted ?? false;
  const isOwner = request?.ownerId === session?.user.id;
  const chatBlockedByStatus = request ? request.status !== 'OPEN' : false;
  const chatDisabled = Boolean(isOwner || chatBlockedByStatus);
  const canCancelOwnRequest = Boolean(isOwner && request?.status === 'OPEN');
  const canMatchOwnRequest = Boolean(isOwner && request?.status === 'OPEN');

  const toggleWishlist = async () => {
    if (!request) {
      return;
    }

    if (!isLoggedIn || !session) {
      router.push(withReturnTo(appRoutes.authLogin, `/exchange-requests/${request.id}`));
      return;
    }

    if (wishlistSavingRef.current) {
      return;
    }

    wishlistSavingRef.current = true;
    setWishlistSaving(true);
    setWishlistError(null);
    setWishlistNotice(null);

    try {
      if (request.isWishlisted) {
        if (request.wishlistId == null) {
          throw new Error('wishlistId is missing for a wishlisted exchange request.');
        }
        const wishlistId = request.wishlistId;
        await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
          deleteExchangeWishlist(accessToken, wishlistId), clearSession,
        );
        setRequest((current) => current ? {
          ...current,
          isWishlisted: false,
          wishlistCount: Math.max(0, current.wishlistCount - 1),
          wishlistId: null,
        } : current);
        setWishlistNotice('위시리스트에서 제거했습니다.');
      } else {
        const createdItem = await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
          createExchangeWishlist(accessToken, request.id), clearSession,
        );
        setRequest((current) => current ? {
          ...current,
          isWishlisted: true,
          wishlistCount: createdItem.exchangeRequest.wishlistCount,
          wishlistId: createdItem.id,
        } : current);
        setWishlistNotice('위시리스트에 추가했습니다.');
      }
    } catch (saveError) {
      setWishlistError(getDisplayErrorMessage(saveError, '위시리스트를 변경하지 못했습니다.', {
        forbidden: '위시리스트를 변경할 수 없습니다. 다시 로그인한 뒤 시도해 주세요.',
      }));
    } finally {
      wishlistSavingRef.current = false;
      setWishlistSaving(false);
    }
  };

  const openChat = async () => {
    if (!request) {
      return;
    }

    const returnPath = `/exchange-requests/${request.id}`;

    if (!isLoggedIn || !session) {
      router.push(`${appRoutes.authLogin}?returnTo=${encodeURIComponent(returnPath)}`);
      return;
    }

    setChatError(null);
    setChatOpening(true);

    try {
      const response = await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
        openChatRoom(request.id, accessToken), clearSession,
      );

      router.push(`/chat-rooms/${response.room.id}`);
    } catch (openError) {
      const buttonLabel = openError instanceof ApiRequestError && openError.status === 409
        ? '잠시 후 다시 시도해 주세요.'
        : '버튼을 다시 눌러 재시도할 수 있습니다.';
      setChatError(`${getDisplayErrorMessage(openError, '채팅방을 열지 못했습니다.', {
        forbidden: '이 교환글에서는 채팅을 시작할 수 없습니다.',
      })} ${buttonLabel}`);
    } finally {
      setChatOpening(false);
    }
  };

  const cancelOwnRequest = async () => {
    if (!request || !session || !canCancelOwnRequest || cancelling || matching) {
      return;
    }

    setCancelling(true);
    setOwnerActionError(null);
    setOwnerActionNotice(null);

    try {
      const cancelledRequest = await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
        cancelExchangeRequest(accessToken, request.id), clearSession,
      );
      setRequest(cancelledRequest);
      setOwnerActionNotice('교환글을 취소했습니다.');
    } catch (cancelError) {
      setOwnerActionError(getDisplayErrorMessage(cancelError, '교환글을 취소하지 못했습니다.', {
        forbidden: '이 교환글을 취소할 수 없습니다.',
      }));
    } finally {
      setCancelling(false);
    }
  };

  const matchOwnRequest = async () => {
    if (!request || !session || !canMatchOwnRequest || matching || cancelling) {
      return;
    }

    setMatching(true);
    setOwnerActionError(null);
    setOwnerActionNotice(null);

    try {
      const matchedRequest = await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
        markExchangeRequestMatched(accessToken, request.id), clearSession,
      );
      setRequest(matchedRequest);
      setOwnerActionNotice('교환을 완료 처리했습니다.');
    } catch (matchError) {
      setOwnerActionError(getDisplayErrorMessage(matchError, '교환을 완료 처리하지 못했습니다.', {
        forbidden: '이 교환글을 완료 처리할 수 없습니다.',
      }));
    } finally {
      setMatching(false);
    }
  };

  if (loading || !isHydrated) {
    return (
        <Screen active="explore">
        <ScreenHeader onPressBack={() => navigateBackOrReplace(appRoutes.explore)} title="교환글" />
        <LoadingState message="교환글과 위시리스트 상태를 불러오는 중입니다." />
      </Screen>
    );
  }

  if (!request) {
    return (
      <Screen active="explore">
        <ScreenHeader onPressBack={() => navigateBackOrReplace(appRoutes.explore)} title="교환글" />
        <StatusStateCard
          description={error ?? '교환글 상세를 불러오지 못했습니다.'}
          footer={<Button onPress={() => router.replace(appRoutes.explore)} text="둘러보기" />}
          title="교환글을 불러오지 못했습니다."
          tone="error"
        />
      </Screen>
    );
  }

  return (
    <Screen active="explore">
      <ScreenHeader onPressBack={() => navigateBackOrReplace(appRoutes.explore)} title="교환글" />
      <ExchangeRequestCard
        accessory={(
          <WishlistToggleButton
            active={wishlisted}
            compact
            count={request.wishlistCount}
            loading={wishlistSaving}
            onPress={() => void toggleWishlist()}
            title={isLoggedIn ? (wishlisted ? '관심 목록에서 제거' : '관심 목록에 추가') : '로그인 후 관심 목록에 추가'}
          />
        )}
        footer={(
          <View style={styles.heroFooter}>
            <View style={styles.heroActionCard}>
              <View style={styles.actionCopy}>
                <Text style={styles.actionTitle}>채팅</Text>
                <Text style={styles.actionDescription}>
                  {isOwner
                  ? '내 글에는 새 채팅을 열 수 없습니다.'
                  : chatBlockedByStatus
                    ? `${getExchangeStatusLabel(request.status)} 상태입니다. ${getExchangeChatBlockedReason(request.status)}`
                    : isLoggedIn
                      ? '좌석 조건을 바로 조율할 수 있습니다.'
                      : '로그인 후 채팅을 열 수 있습니다.'}
                </Text>
              </View>
              <View style={styles.primaryActionRow}>
                <Button
                  disabled={chatDisabled}
                  loading={chatOpening}
                  onPress={() => void openChat()}
                  style={styles.chatButton}
                  text={isOwner
                    ? '내 게시글'
                    : chatBlockedByStatus
                      ? getExchangeStatusLabel(request.status)
                      : isLoggedIn
                        ? '채팅 열기'
                        : '로그인 후 채팅'}
                />
              </View>
            </View>
            <View style={styles.actionStack}>
              {isOwner ? (
                <View style={styles.ownerPanel}>
                  {canMatchOwnRequest ? (
                    <Button
                      loading={matching}
                      onPress={() => void matchOwnRequest()}
                      text="교환 완료"
                      variant="secondary"
                    />
                  ) : null}
                  <Button
                    disabled={!canCancelOwnRequest}
                    loading={cancelling}
                    onPress={() => void cancelOwnRequest()}
                    text={canCancelOwnRequest ? '교환글 취소' : getExchangeStatusLabel(request.status)}
                    variant="tertiary"
                  />
                </View>
              ) : null}
              {chatBlockedByStatus ? (
                <View style={styles.inlineNotice}>
                  <Text style={styles.inlineNoticeText}>{getExchangeChatBlockedReason(request.status)}</Text>
                </View>
              ) : null}
              {chatError ? (
                <View style={styles.inlineError}>
                  <Text style={styles.inlineErrorText}>{chatError}</Text>
                </View>
              ) : null}
              {wishlistNotice ? (
                <View style={styles.inlineNotice}>
                  <Text style={styles.inlineNoticeText}>{wishlistNotice}</Text>
                  {wishlisted ? <Button onPress={() => router.push(appRoutes.exchangeWishlist)} text="저장 목록 보기" variant="secondary" /> : null}
                </View>
              ) : null}
              {wishlistError ? (
                <View style={styles.inlineError}>
                  <Text style={styles.inlineErrorText}>{wishlistError}</Text>
                </View>
              ) : null}
              {ownerActionNotice ? (
                <View style={styles.inlineNotice}>
                  <Text style={styles.inlineNoticeText}>{ownerActionNotice}</Text>
                </View>
              ) : null}
              {ownerActionError ? (
                <View style={styles.inlineError}>
                  <Text style={styles.inlineErrorText}>{ownerActionError}</Text>
                </View>
              ) : null}
            </View>
          </View>
        )}
        request={request}
        variant="hero"
      />
      <Card style={styles.sectionCard} tone="soft">
        <Text style={styles.sectionLabel}>희망 조건</Text>
        <View style={styles.conditionBlock}>
          <Text style={styles.conditionText}>구역 {request.desiredSection ?? '미입력'}</Text>
          <Text style={styles.conditionText}>열 {request.desiredRow ?? '미입력'}</Text>
        </View>
        {request.note ? (
          <View style={styles.noteBox}>
            <Text style={styles.noteLabel}>메모</Text>
            <Text style={styles.noteText}>{request.note}</Text>
          </View>
        ) : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actionCopy: {
    gap: 3,
  },
  actionDescription: {
    color: theme.colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  actionStack: {
    gap: 8,
  },
  actionTitle: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 19,
  },
  chatButton: {
    flex: 1,
  },
  conditionBlock: {
    gap: 4,
  },
  conditionText: {
    color: theme.colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  noteBox: {
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  noteLabel: {
    color: theme.colors.textSoft,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 16,
  },
  noteText: {
    color: theme.colors.text,
    fontSize: 14,
    lineHeight: 20,
  },
  ownerPanel: {
    gap: 8,
  },
  inlineError: {
    backgroundColor: theme.colors.dangerSurface,
    borderColor: theme.colors.dangerBorder,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  inlineErrorText: {
    color: theme.colors.errorContainer,
    fontSize: 12,
    lineHeight: 18,
  },
  inlineNotice: {
    backgroundColor: theme.colors.secondaryContainer,
    borderColor: theme.colors.border,
    borderRadius: 18,
    borderWidth: 1,
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  inlineNoticeText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  heroActionCard: {
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  heroFooter: {
    gap: 10,
    marginTop: 12,
  },
  primaryActionRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  sectionCard: {
    gap: 10,
  },
  sectionLabel: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 19,
  },
});
