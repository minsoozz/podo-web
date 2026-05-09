import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { listExchangeWishlistPage } from '@/entities/exchange-wishlist/api/exchange-wishlist-api';
import { authenticatedRequestWithRefresh } from '@/features/auth/api/auth-api';
import { useAuth } from '@/features/auth/providers/auth-provider';
import { appRoutes } from '@/shared/config/routes';
import { theme } from '@/shared/config/theme';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { TabPage } from '@/shared/ui/tab-page';

function SummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryStat}>
      <Text style={styles.summaryValue}>{value}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </View>
  );
}

function HubRow({
  icon,
  onPress,
  right,
  subtitle,
  title,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
  right?: ReactNode;
  subtitle: string;
  title: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.hubRow, pressed ? styles.rowPressed : null]}
    >
      <View style={styles.hubIcon}>
        <Ionicons color={theme.colors.primary} name={icon} size={18} />
      </View>
      <View style={styles.hubBody}>
        <Text style={styles.hubTitle}>{title}</Text>
        <Text style={styles.hubSubtitle}>{subtitle}</Text>
      </View>
      {right ?? <Ionicons color={theme.colors.textSoft} name="chevron-forward" size={16} />}
    </Pressable>
  );
}

function SettingRow({
  icon,
  onPress,
  right,
  title,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
  right?: ReactNode;
  title: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.settingRow, pressed ? styles.rowPressed : null]}
    >
      <Ionicons color={theme.colors.textSoft} name={icon} size={18} />
      <Text style={styles.settingTitle}>{title}</Text>
      {right ?? <Ionicons color={theme.colors.textSoft} name="chevron-forward" size={16} style={styles.settingArrow} />}
    </Pressable>
  );
}

export default function MoreScreen() {
  const { clearSession, isHydrated, isLoggedIn, logout, session, setSession } = useAuth();
  const [wishlistCount, setWishlistCount] = useState<number | null>(null);
  const [wishlistState, setWishlistState] = useState<'idle' | 'loading' | 'loaded' | 'error'>('idle');

  useEffect(() => {
    let active = true;

    async function load() {
      if (!session) {
        setWishlistCount(null);
        setWishlistState('idle');
        return;
      }

      setWishlistState('loading');

      try {
        const wishlistPage = await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
          listExchangeWishlistPage(accessToken), clearSession,
        );

        if (active) {
          setWishlistCount(wishlistPage.totalElements);
          setWishlistState('loaded');
        }
      } catch {
        if (active) {
          setWishlistCount(null);
          setWishlistState('error');
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [clearSession, session, setSession]);

  if (!isHydrated) {
    return null;
  }

  if (!isLoggedIn) {
    return (
      <TabPage active="more" contentContainerStyle={styles.content}>
        <View style={styles.accountHero}>
          <View style={styles.accountHeader}>
            <View style={styles.guestIcon}>
              <Ionicons color={theme.colors.primaryDim} name="person-circle-outline" size={24} />
            </View>
            <View style={styles.accountCopy}>
              <Text style={styles.accountLabel}>마이</Text>
              <Text style={styles.accountTitle}>로그인 후 내 활동을 확인하세요</Text>
              <Text style={styles.accountMeta}>저장 목록과 채팅을 이어볼 수 있습니다.</Text>
            </View>
          </View>
        </View>

        <View style={styles.guestActionGroup}>
          <Button onPress={() => router.push(`${appRoutes.authLogin}?returnTo=${encodeURIComponent(appRoutes.more)}`)} text="로그인" />
          <Button onPress={() => router.push(appRoutes.explore)} text="둘러보기" variant="secondary" />
        </View>

        <View style={styles.section}>
          <Card style={styles.sectionCard} tone="soft">
            <HubRow
              icon="document-text-outline"
              onPress={() => router.push(appRoutes.support)}
              subtitle="이용 안내와 문의"
              title="고객지원"
            />
          </Card>
        </View>
      </TabPage>
    );
  }

  const wishlistSummary = wishlistState === 'loading'
    ? '불러오는 중'
    : wishlistState === 'error'
      ? '다시 확인 필요'
      : `${wishlistCount ?? 0}건`;

  return (
    <TabPage active="more" contentContainerStyle={styles.content}>
      <View style={styles.accountHero}>
        <View style={styles.accountHeader}>
          <View style={styles.avatarWrap}>
            <View style={styles.avatar} />
          </View>
          <View style={styles.accountCopy}>
            <Text style={styles.accountLabel}>마이</Text>
            <Text style={styles.accountTitle}>{session?.user.nickname ?? '게스트 사용자'}</Text>
            <Text style={styles.accountMeta}>{session?.user.role === 'ADMIN' ? '관리자 계정' : '인증 사용자'}</Text>
          </View>
        </View>
      </View>

      <View style={styles.summaryRow}>
        <SummaryStat label="위시리스트" value={wishlistSummary} />
        <SummaryStat label="채팅" value="바로 이어보기" />
        <SummaryStat label="내 등록 글" value="상태 확인" />
      </View>

      <View style={styles.section}>
        <Card style={styles.sectionCard}>
          <Text style={styles.sectionEyebrow}>내 활동</Text>
          <Text style={styles.sectionHeading}>최근 활동</Text>
          <HubRow
            icon="chatbubble-ellipses-outline"
            onPress={() => router.push(appRoutes.chatRooms)}
            subtitle="진행 중인 대화 확인"
            title="채팅"
          />
          <HubRow
            icon="swap-horizontal-outline"
            onPress={() => router.push(appRoutes.myExchanges)}
            subtitle="내가 올린 글 상태 확인"
            title="내 등록 글"
          />
          <HubRow
            icon="heart"
            onPress={() => router.push(appRoutes.exchangeWishlist)}
            subtitle={
              wishlistState === 'loading'
                ? '불러오는 중'
                : wishlistState === 'error'
                  ? '저장 목록을 다시 확인해 주세요'
                : wishlistCount === null || wishlistCount === 0
                    ? '아직 저장한 교환글이 없습니다'
                    : `저장한 교환글 ${wishlistCount}건`
            }
            title="저장 목록"
          />
        </Card>
      </View>

      <View style={styles.section}>
        <Card style={styles.settingsCard} tone="soft">
          <Text style={styles.sectionEyebrow}>설정</Text>
          <Text style={styles.sectionHeading}>설정</Text>
          <SettingRow
            icon="notifications-outline"
            onPress={() => router.push(appRoutes.notifications)}
            title="알림"
          />
          <SettingRow icon="person-outline" onPress={() => router.push(appRoutes.accountSettings)} title="계정 설정" />
          <SettingRow icon="document-text-outline" onPress={() => router.push(appRoutes.support)} title="고객지원" />
        </Card>
      </View>

      {session?.user.role === 'ADMIN' ? (
        <View style={styles.section}>
          <Card style={styles.sectionCard}>
            <HubRow
              icon="musical-notes"
              onPress={() => router.push(appRoutes.adminConcertEvents)}
              subtitle="공연 등록·수정"
              title="콘서트 관리"
            />
            <HubRow
              icon="add"
              onPress={() => router.push(appRoutes.adminConcertEventNew)}
              subtitle="새 공연 등록"
              title="콘서트 신규 등록"
            />
          </Card>
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={async () => {
          await logout();
          router.replace(appRoutes.home);
        }}
        style={styles.logoutButton}
      >
        <Ionicons color={theme.colors.textMuted} name="log-out-outline" size={18} />
        <Text style={styles.logoutText}>로그아웃</Text>
      </Pressable>

      <Text style={styles.versionText}>버전 2.4.1 (빌드 890)</Text>
    </TabPage>
  );
}

const styles = StyleSheet.create({
  accountCopy: {
    flex: 1,
    gap: 2,
  },
  accountHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 14,
    paddingTop: 2,
  },
  accountHero: {
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    padding: 14,
  },
  accountLabel: {
    color: theme.colors.textSoft,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.8,
    lineHeight: 16,
  },
  accountMeta: {
    color: theme.colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  accountTitle: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 24,
  },
  avatar: {
    backgroundColor: theme.colors.primaryContainer,
    borderRadius: 36,
    height: 72,
    width: 72,
  },
  avatarWrap: {
    position: 'relative',
  },
  content: {
    gap: 14,
    paddingBottom: 110,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  guestActionGroup: {
    flexDirection: 'row',
    gap: 10,
  },
  guestIcon: {
    alignItems: 'center',
    backgroundColor: theme.colors.primaryContainer,
    borderRadius: theme.radius.pill,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  hubBody: {
    flex: 1,
    gap: 2,
  },
  hubIcon: {
    alignItems: 'center',
    backgroundColor: theme.colors.secondaryContainer,
    borderRadius: 999,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  hubRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    minHeight: 64,
  },
  hubSubtitle: {
    color: theme.colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  hubTitle: {
    color: theme.colors.text,
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 20,
  },
  logoutButton: {
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: theme.radius.lg,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    paddingVertical: 14,
  },
  logoutText: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
  },
  rowPressed: {
    opacity: 0.72,
  },
  section: {
    gap: 0,
  },
  sectionCard: {
    gap: 12,
    padding: 14,
  },
  sectionEyebrow: {
    color: theme.colors.textSoft,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.8,
    lineHeight: 16,
  },
  sectionHeading: {
    color: theme.colors.text,
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 21,
  },
  settingArrow: {
    marginLeft: 'auto',
  },
  settingRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    minHeight: 52,
  },
  settingsCard: {
    gap: 12,
    padding: 14,
  },
  settingTitle: {
    color: theme.colors.text,
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
  summaryLabel: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  summaryStat: {
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    flex: 1,
    gap: 4,
    minHeight: 68,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  summaryValue: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
  },
  versionText: {
    color: theme.colors.textSoft,
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
  },
});
