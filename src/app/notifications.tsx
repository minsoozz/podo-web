import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fetchNotifications, markAllNotificationsRead, markNotificationRead } from '@/entities/notification/api/notification-api';
import type { AppNotification } from '@/entities/notification/model/notification';
import { authenticatedRequestWithRefresh } from '@/features/auth/api/auth-api';
import { useAuth } from '@/features/auth/providers/auth-provider';
import { getDisplayErrorMessage } from '@/shared/api/client';
import { appRoutes, withReturnTo } from '@/shared/config/routes';
import { theme } from '@/shared/config/theme';
import { formatKoreanDateTime } from '@/shared/lib/display-labels';
import { navigateBackOrReplace } from '@/shared/lib/navigation';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { LoadingState } from '@/shared/ui/loading-state';
import { Screen } from '@/shared/ui/screen';
import { ScreenHeader } from '@/shared/ui/screen-header';

export default function NotificationsScreen() {
  const { clearSession, isHydrated, isLoggedIn, session, setSession } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      if (!session) {
        setNotifications([]);
        setUnreadCount(0);
        return;
      }

      setLoading(true);
      setErrorMessage(null);

      try {
        const response = await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
          fetchNotifications(accessToken), clearSession,
        );
        if (active) {
          setNotifications(response.content);
          setUnreadCount(response.unreadCount);
        }
      } catch (error) {
        if (active) {
          setErrorMessage(getDisplayErrorMessage(error, '알림을 불러오지 못했습니다.'));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    if (isHydrated && isLoggedIn) {
      void load();
    }

    return () => {
      active = false;
    };
  }, [clearSession, isHydrated, isLoggedIn, session, setSession]);

  const markRead = async (notification: AppNotification) => {
    if (!session) {
      return;
    }

    try {
      const updated = notification.isRead
        ? notification
        : await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
          markNotificationRead(accessToken, notification.id), clearSession,
        );
      setNotifications((current) => current.map((item) => item.id === updated.id ? updated : item));
      setUnreadCount((current) => notification.isRead ? current : Math.max(0, current - 1));

      if (notification.relatedChatRoomId) {
        router.push(`/chat-rooms/${notification.relatedChatRoomId}`);
        return;
      }

      if (notification.relatedExchangeRequestId) {
        router.push(`/exchange-requests/${notification.relatedExchangeRequestId}`);
      }
    } catch (error) {
      setErrorMessage(getDisplayErrorMessage(error, '알림 상태를 변경하지 못했습니다.'));
    }
  };

  const markAllRead = async () => {
    if (!session || unreadCount === 0) {
      return;
    }

    try {
      await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
        markAllNotificationsRead(accessToken), clearSession,
      );
      setNotifications((current) => current.map((notification) => ({
        ...notification,
        isRead: true,
        readAt: notification.readAt ?? new Date().toISOString(),
      })));
      setUnreadCount(0);
    } catch (error) {
      setErrorMessage(getDisplayErrorMessage(error, '알림을 모두 읽음 처리하지 못했습니다.'));
    }
  };

  return (
    <Screen active="more">
      <ScreenHeader onPressBack={() => navigateBackOrReplace(appRoutes.more)} title="알림" subtitle={isLoggedIn ? `읽지 않은 알림 ${unreadCount}개` : '로그인 후 내 교환 활동을 확인합니다.'} />

      {!isLoggedIn ? (
        <Card style={styles.stateCard} tone="soft">
          <Ionicons color={theme.colors.primary} name="information-circle-outline" size={24} />
          <Text style={styles.stateTitle}>로그인 후 내 교환 활동을 확인할 수 있습니다.</Text>
          <Text style={styles.stateText}>채팅, 위시리스트, 내가 작성한 교환글로 바로 이동할 수 있습니다.</Text>
          <Button onPress={() => router.push(withReturnTo(appRoutes.authLogin, appRoutes.notifications))} text="로그인하고 알림 보기" />
        </Card>
      ) : (
        <View style={styles.content}>
          {loading ? <LoadingState message="알림을 불러오는 중입니다." /> : null}
          {errorMessage ? (
            <Card style={styles.errorCard} tone="soft">
              <Text style={styles.errorText}>{errorMessage}</Text>
              <Button onPress={() => router.replace(appRoutes.notifications)} text="다시 불러오기" variant="secondary" />
            </Card>
          ) : null}

          {!loading && notifications.length === 0 ? (
            <Card style={styles.stateCard} tone="soft">
              <Ionicons color={theme.colors.primary} name="notifications-outline" size={24} />
              <Text style={styles.stateTitle}>아직 확인할 알림이 없습니다.</Text>
              <Text style={styles.stateText}>키워드 구독과 일치하는 새 교환글이 생기면 이곳에 표시됩니다.</Text>
            </Card>
          ) : null}

          {notifications.length > 0 ? (
            <Card style={styles.actionCard}>
              <View style={styles.listHeader}>
                <Text style={styles.sectionTitle}>최근 알림</Text>
                <Button disabled={unreadCount === 0} onPress={() => void markAllRead()} text="모두 읽음" variant="secondary" />
              </View>
              {notifications.map((notification) => (
                <Pressable
                  accessibilityLabel={`${notification.title} 알림 열기`}
                  accessibilityRole="button"
                  key={notification.id}
                  onPress={() => void markRead(notification)}
                  style={[styles.notificationItem, !notification.isRead && styles.unreadNotificationItem]}
                >
                  <View style={styles.notificationTextWrap}>
                    <Text style={styles.notificationTitle}>{notification.title}</Text>
                    <Text style={styles.notificationBody}>{notification.body}</Text>
                    <Text style={styles.notificationMeta}>{formatKoreanDateTime(notification.createdAt)}</Text>
                  </View>
                  {!notification.isRead ? <View style={styles.unreadDot} /> : null}
                </Pressable>
              ))}
            </Card>
          ) : null}

          <Card style={styles.actionCard}>
            <Text style={styles.sectionTitle}>빠른 이동</Text>
            <Button onPress={() => router.push(appRoutes.chatRooms)} text="내 채팅 보기" />
            <Button onPress={() => router.push(appRoutes.exchangeWishlist)} text="내 위시리스트 보기" variant="secondary" />
            <Button onPress={() => router.push(appRoutes.myExchanges)} text="내 교환 내역 보기" variant="secondary" />
          </Card>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  actionCard: {
    gap: 12,
  },
  content: {
    gap: 16,
  },
  errorCard: {
    gap: 10,
  },
  errorText: {
    color: theme.colors.errorContainer,
    fontSize: 13,
    lineHeight: 19,
  },
  listHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'space-between',
  },
  notificationBody: {
    color: theme.colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  notificationItem: {
    alignItems: 'flex-start',
    backgroundColor: theme.colors.background,
    borderRadius: theme.radius.lg,
    flexDirection: 'row',
    gap: 10,
    padding: 14,
  },
  notificationMeta: {
    color: theme.colors.textSoft,
    fontSize: 11,
    lineHeight: 15,
  },
  notificationTextWrap: {
    flex: 1,
    gap: 4,
  },
  notificationTitle: {
    color: theme.colors.text,
    fontSize: 15,
    fontWeight: '800',
    lineHeight: 20,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  stateCard: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 24,
  },
  stateText: {
    color: theme.colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  stateTitle: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  unreadDot: {
    backgroundColor: theme.colors.primary,
    borderRadius: 5,
    height: 10,
    marginTop: 5,
    width: 10,
  },
  unreadNotificationItem: {
    borderColor: theme.colors.primary,
    borderWidth: 1,
  },
});
