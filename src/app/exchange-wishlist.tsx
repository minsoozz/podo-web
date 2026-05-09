import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/features/auth/providers/auth-provider';
import { ExchangeRequestListCard } from '@/features/exchange-request/components/exchange-request-list-card';
import { useExchangeWishlist } from '@/features/exchange-wishlist/hooks/use-exchange-wishlist';
import { appRoutes, withReturnTo } from '@/shared/config/routes';
import { theme } from '@/shared/config/theme';
import { navigateBackOrReplace } from '@/shared/lib/navigation';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { LoadingState } from '@/shared/ui/loading-state';
import { Screen } from '@/shared/ui/screen';
import { ScreenHeader } from '@/shared/ui/screen-header';
import { StatusStateCard } from '@/shared/ui/status-state-card';

export default function ExchangeWishlistScreen() {
  const { clearSession, isHydrated, isLoggedIn, session, setSession } = useAuth();
  const { count, error, isLoading, items, reload, savingRequestId, toggle } = useExchangeWishlist({
    clearSession,
    session,
    setSession,
  });

  const emptyState = useMemo(() => {
    if (!isHydrated || isLoading) {
      return false;
    }

    return items.length === 0;
  }, [isHydrated, isLoading, items.length]);

  useEffect(() => {
    if (isHydrated && !isLoggedIn) {
      router.replace(withReturnTo(appRoutes.authLogin, appRoutes.exchangeWishlist));
    }
  }, [isHydrated, isLoggedIn]);

  if (!isHydrated) {
    return null;
  }

  if (!isLoggedIn) {
    return null;
  }

  const toggleWishlist = async (exchangeRequestId: number) => {
    await toggle(exchangeRequestId);
  };

  return (
    <Screen active="more">
      <ScreenHeader
        onPressBack={() => navigateBackOrReplace(appRoutes.more)}
        subtitle={isLoading ? '저장 목록을 불러오는 중입니다.' : `저장 ${count}건`}
        title="위시리스트"
      />
      <View style={styles.content}>
        <Card style={styles.summaryCard} tone="soft">
          <View style={styles.summaryIcon}>
            <Ionicons color={theme.colors.onTertiaryContainer} name="heart" size={18} />
          </View>
          <View style={styles.summaryBody}>
            <Text style={styles.summaryTitle}>저장한 교환글</Text>
            <Text style={styles.summarySubtitle}>탐색과 상세에서 추가한 목록입니다.</Text>
          </View>
          <Text style={styles.summaryCount}>{count}</Text>
        </Card>

        {isLoading ? <LoadingState message="위시리스트를 불러오는 중입니다." style={styles.helperText} /> : null}
        {error ? (
          <StatusStateCard
            description={error}
            footer={
              <>
                <Button onPress={reload} text="다시 시도" />
                <Button onPress={() => router.replace(appRoutes.explore)} text="교환글 보러가기" variant="secondary" />
              </>
            }
            title="위시리스트를 불러오지 못했습니다."
            tone="error"
          />
        ) : null}

        {emptyState ? (
          <StatusStateCard
            description="탐색이나 상세에서 관심 있는 교환글을 저장해 보세요."
            footer={<Button onPress={() => router.replace(appRoutes.explore)} text="둘러보기" />}
            title="아직 추가한 교환글이 없습니다."
            titleStyle={styles.emptyTitle}
          />
        ) : (
          <View style={styles.list}>
            {items.map((item) => (
              <ExchangeRequestListCard
                key={item.id}
                actionLabel="관심 목록에서 제거"
                loading={savingRequestId === item.exchangeRequest.id}
                onPressDetail={() => router.push(`/exchange-requests/${item.exchangeRequest.id}`)}
                onToggleWishlist={() => void toggleWishlist(item.exchangeRequest.id)}
                request={item.exchangeRequest}
                wishlisted
              />
            ))}
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 16,
    paddingBottom: 8,
  },
  detail: {
    color: theme.colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  emptyTitle: {
    fontSize: 17,
  },
  helperText: {
    color: theme.colors.textMuted,
    fontSize: 13,
  },
  list: {
    gap: 12,
  },
  summaryBody: {
    flex: 1,
    gap: 2,
  },
  summaryCard: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  summaryCount: {
    color: theme.colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  summaryIcon: {
    alignItems: 'center',
    backgroundColor: theme.colors.tertiaryContainer,
    borderRadius: 999,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  summarySubtitle: {
    color: theme.colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  summaryTitle: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
});
