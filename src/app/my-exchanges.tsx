import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/features/auth/providers/auth-provider';
import { ExchangeRequestMetaBlock } from '@/features/exchange-request/components/exchange-request-meta-block';
import { useMyExchangeRequests } from '@/features/exchange-request/hooks/use-my-exchange-requests';
import { appRoutes } from '@/shared/config/routes';
import { theme } from '@/shared/config/theme';
import { formatKoreanDateTime, getExchangeStatusLabel } from '@/shared/lib/display-labels';
import { navigateBackOrReplace } from '@/shared/lib/navigation';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { LoadingState } from '@/shared/ui/loading-state';
import { Screen } from '@/shared/ui/screen';
import { ScreenHeader } from '@/shared/ui/screen-header';
import { StatusStateCard } from '@/shared/ui/status-state-card';

export default function MyExchangesScreen() {
  const { clearSession, isHydrated, isLoggedIn, session, setSession } = useAuth();
  const {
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
  } = useMyExchangeRequests({
    clearSession,
    enabled: isHydrated && isLoggedIn && Boolean(session),
    session,
    setSession,
  });

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    if (!isLoggedIn || !session) {
      router.replace(`${appRoutes.authLogin}?returnTo=${encodeURIComponent(appRoutes.myExchanges)}`);
    }
  }, [isHydrated, isLoggedIn, session]);

  const summaryValue = useMemo(() => {
    if (loading) {
      return '불러오는 중';
    }

    if (screenState === 'error') {
      return '다시 확인';
    }

    return `${items.length}건`;
  }, [items.length, loading, screenState]);

  if (!isHydrated || !isLoggedIn) {
    return null;
  }

  return (
    <Screen active="more">
      <ScreenHeader onPressBack={() => navigateBackOrReplace(appRoutes.more)} title="내 교환 내역" subtitle="내가 작성한 교환글과 현재 상태를 확인합니다." />

      <View style={styles.summaryBlock}>
        <Text style={styles.summaryLabel}>작성 교환글</Text>
        <Text style={styles.summaryValue}>{summaryValue}</Text>
      </View>

      {loading ? <LoadingState message="내가 작성한 교환글을 불러오는 중입니다." style={styles.helperText} /> : null}

      {actionNotice ? (
        <Card style={styles.noticeCard} tone="soft">
          <Text style={styles.noticeText}>{actionNotice}</Text>
        </Card>
      ) : null}

      {actionError ? (
        <Card style={styles.errorNoticeCard} tone="soft">
          <Text style={styles.errorNoticeText}>{actionError}</Text>
        </Card>
      ) : null}

      {!loading && screenState === 'error' ? (
        <StatusStateCard
          description={error ?? '내 교환 내역을 불러오지 못했습니다.'}
          footer={
            <>
              <Button onPress={reload} text="다시 시도" />
              <Button onPress={() => router.push(appRoutes.exchangeNew)} text="새 교환글 등록" variant="secondary" />
            </>
          }
          title="내 교환 내역을 불러오지 못했습니다."
          tone="error"
        />
      ) : null}

      {!loading && screenState === 'empty' ? (
        <StatusStateCard
          description="등록한 글이 생기면 상태별로 이 화면에 표시됩니다."
          footer={
            <>
              <Button onPress={() => router.push(appRoutes.exchangeNew)} text="첫 교환글 등록" />
              <Button onPress={() => router.push(appRoutes.explore)} text="탐색으로 이동" variant="secondary" />
            </>
          }
          title="작성한 교환글이 없습니다."
        />
      ) : null}

      {!loading && screenState === 'ready' ? (
        <View style={styles.list}>
          {items.map((item) => (
            <Card key={item.id} style={styles.itemCard}>
              <ExchangeRequestMetaBlock request={item} />
              <Text style={styles.createdAt}>등록일 {formatKoreanDateTime(item.createdAt)}</Text>
              {item.chatSummary?.chatRoomCount ? (
                <Text style={styles.chatSummary}>
                  연결된 채팅 {item.chatSummary.chatRoomCount}개
                  {item.chatSummary.latestChatUpdatedAt ? ` · 최근 ${formatKoreanDateTime(item.chatSummary.latestChatUpdatedAt)}` : ''}
                </Text>
              ) : null}
              <View style={styles.itemActions}>
                {item.chatSummary?.latestChatRoomId ? (
                  <Button
                    onPress={() => router.push(`/chat-rooms/${item.chatSummary?.latestChatRoomId}`)}
                    text="최근 채팅 보기"
                    variant="secondary"
                  />
                ) : null}
                <Button onPress={() => router.push(`/exchange-requests/${item.id}`)} text="상세 보기" variant="secondary" />
                {item.status === 'OPEN' ? (
                  <Button
                    loading={matchingId === item.id}
                    onPress={() => void markMatched(item)}
                    text="교환 완료"
                    variant="tertiary"
                  />
                ) : null}
                <Button
                  disabled={item.status !== 'OPEN'}
                  loading={cancellingId === item.id}
                  onPress={() => void cancelRequest(item)}
                  text={item.status === 'OPEN' ? '교환글 취소' : `${getExchangeStatusLabel(item.status)}`}
                  variant="tertiary"
                />
              </View>
            </Card>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  helperText: {
    color: theme.colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  errorNoticeCard: {
    backgroundColor: theme.colors.dangerContainer,
  },
  errorNoticeText: {
    color: theme.colors.errorContainer,
    fontSize: 13,
    lineHeight: 19,
  },
  createdAt: {
    color: theme.colors.textSoft,
    fontSize: 12,
    lineHeight: 18,
  },
  chatSummary: {
    color: theme.colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  itemActions: {
    gap: 8,
  },
  itemCard: {
    gap: 12,
  },
  list: {
    gap: 12,
  },
  summaryBlock: {
    backgroundColor: theme.colors.surfaceLow,
    borderRadius: theme.radius.lg,
    gap: 4,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  summaryLabel: {
    color: theme.colors.textSoft,
    fontSize: 13,
    fontWeight: '700',
  },
  summaryValue: {
    color: theme.colors.text,
    fontSize: 24,
    fontWeight: '900',
    lineHeight: 30,
  },
  noticeCard: {
    backgroundColor: theme.colors.surfaceLow,
  },
  noticeText: {
    color: theme.colors.text,
    fontSize: 13,
    lineHeight: 19,
  },
});
