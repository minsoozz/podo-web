import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { listChatRooms } from '@/entities/chat/api/chat-api';
import type { ChatRoom } from '@/entities/chat/model/chat';
import { authenticatedRequestWithRefresh } from '@/features/auth/api/auth-api';
import { useAuth } from '@/features/auth/providers/auth-provider';
import { appRoutes } from '@/shared/config/routes';
import { theme } from '@/shared/config/theme';
import { formatChatTimestamp, getChatRoomStatusLabel, getChatRoomStatusTone } from '@/shared/lib/display-labels';
import { navigateBackOrReplace } from '@/shared/lib/navigation';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { Screen } from '@/shared/ui/screen';
import { ScreenHeader } from '@/shared/ui/screen-header';
import { StatusChip } from '@/shared/ui/status-chip';

const CHAT_ROOM_PAGE_SIZE = 20;

export default function ChatRoomsScreen() {
  const { clearSession, isHydrated, isLoggedIn, session, setSession } = useAuth();
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    if (!isLoggedIn || !session) {
      setLoading(false);
      return;
    }

    const activeSession = session;

    let active = true;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const result = await authenticatedRequestWithRefresh(activeSession, setSession, (accessToken) =>
          listChatRooms(accessToken, { page: 0, size: CHAT_ROOM_PAGE_SIZE }), clearSession,
        );

        if (active) {
          setRooms(result.content);
          setCurrentPage(result.page);
          setHasNext(result.hasNext);
        }
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : '채팅방을 불러오지 못했습니다.');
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
  }, [clearSession, isHydrated, isLoggedIn, reloadNonce, session, setSession]);

  const loadMore = async () => {
    if (!session || loadingMore || !hasNext) {
      return;
    }

    setLoadingMore(true);
    setError(null);

    try {
      const nextPage = currentPage + 1;
      const result = await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
        listChatRooms(accessToken, { page: nextPage, size: CHAT_ROOM_PAGE_SIZE }), clearSession,
      );
      setRooms((current) => [...current, ...result.content]);
      setCurrentPage(result.page);
      setHasNext(result.hasNext);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : '채팅방을 더 불러오지 못했습니다.');
    } finally {
      setLoadingMore(false);
    }
  };

  if (!isHydrated) {
    return null;
  }

  if (!isLoggedIn || !session) {
    return (
      <Screen active="more">
        <ScreenHeader
          onPressBack={() => navigateBackOrReplace(appRoutes.more)}
          title="내 채팅"
        />

        <Card style={styles.guestCard}>
          <View style={styles.guestIcon}>
            <Ionicons color={theme.colors.primary} name="chatbubble-ellipses-outline" size={20} />
          </View>
          <Text style={styles.guestTitle}>PODO 채팅은 로그인 후 이용할 수 있습니다.</Text>
          <Text style={styles.guestText}>
            교환글 상세에서 채팅을 시작하면 협의 내역이 여기에 쌓입니다. 로그인 후 원래 보던 화면으로 돌아갈 수 있습니다.
          </Text>
          <Button
            onPress={() => router.push(`${appRoutes.authLogin}?returnTo=${encodeURIComponent(appRoutes.chatRooms)}`)}
            text="로그인하고 이어보기"
          />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen active="more">
      <ScreenHeader
        onPressBack={() => navigateBackOrReplace(appRoutes.more)}
        title="내 채팅"
      />

      <View style={styles.content}>
          {loading ? <Text style={styles.helperText}>채팅방을 불러오는 중입니다.</Text> : null}
          {error ? (
            <Card style={styles.errorCard} tone="soft">
              <Text style={styles.errorTitle}>채팅 목록을 불러오지 못했습니다.</Text>
              <Text style={styles.errorText}>{error}</Text>
              <View style={styles.errorActions}>
                <Button onPress={() => setReloadNonce((current) => current + 1)} text="다시 시도" />
                <Button onPress={() => router.replace(appRoutes.explore)} text="교환글 보러가기" variant="secondary" />
              </View>
            </Card>
          ) : null}
          {!loading && !error && rooms.length === 0 ? (
            <Card style={styles.emptyCard} tone="soft">
              <Text style={styles.emptyTitle}>아직 시작한 채팅이 없습니다.</Text>
              <Text style={styles.emptyText}>교환글 상세에서 채팅 시작 버튼을 누르면 협의 방이 생성됩니다.</Text>
            </Card>
          ) : null}

          {rooms.length > 0 ? (
            <Card style={styles.inboxCard}>
              {rooms.map((room, index) => (
                <Pressable
                  key={room.id}
                  onPress={() => router.push(`/chat-rooms/${room.id}`)}
                  style={({ pressed }) => [
                    styles.roomRow,
                    pressed ? styles.roomRowPressed : null,
                    index < rooms.length - 1 ? styles.roomRowBorder : null,
                  ]}
                >
                  <View style={styles.roomAvatar}>
                    <Ionicons color={theme.colors.primary} name="chatbubble-ellipses-outline" size={18} />
                  </View>
                  <View style={styles.roomMain}>
                    <View style={styles.roomHeader}>
                      <View style={styles.roomIdentity}>
                        <Text numberOfLines={1} style={styles.counterpartName}>{room.counterpart.nickname}</Text>
                        <StatusChip label={getChatRoomStatusLabel(room.status)} tone={getChatRoomStatusTone(room.status)} />
                      </View>
                      <View style={styles.roomAside}>
                        <Text style={styles.roomTime}>{formatChatTimestamp(room.lastMessageAt ?? room.updatedAt)}</Text>
                        {room.unreadCount > 0 ? <Text style={styles.unreadBadge}>{room.unreadCount}</Text> : null}
                      </View>
                    </View>
                    <Text numberOfLines={1} style={styles.roomTitle}>{room.exchangeRequest.eventName}</Text>
                    <Text numberOfLines={1} style={styles.roomMeta}>
                      {room.exchangeRequest.venueSection} / {room.exchangeRequest.seatRow} / {room.exchangeRequest.seatNumber}
                    </Text>
                    <Text numberOfLines={1} style={styles.previewText}>
                      {room.lastMessagePreview ?? '아직 메시지가 없습니다. 먼저 대화를 시작해보세요.'}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </Card>
          ) : null}
          {hasNext ? (
            <Button
              loading={loadingMore}
              onPress={() => void loadMore()}
              text={loadingMore ? '더 불러오는 중' : '채팅 더보기'}
              variant="secondary"
            />
          ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 12,
    paddingBottom: 40,
    paddingTop: 18,
  },
  counterpartName: {
    color: theme.colors.text,
    fontSize: 17,
    fontWeight: '800',
  },
  emptyCard: {
    gap: 8,
    paddingVertical: 22,
  },
  emptyText: {
    color: theme.colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  errorActions: {
    gap: 10,
    marginTop: 8,
  },
  errorCard: {
    gap: 8,
    paddingVertical: 18,
  },
  emptyTitle: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  errorText: {
    color: theme.colors.errorContainer,
    fontSize: 13,
    lineHeight: 18,
  },
  errorTitle: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  guestCard: {
    alignItems: 'center',
    gap: 12,
    marginTop: 20,
    paddingVertical: 28,
  },
  guestIcon: {
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceLow,
    borderRadius: theme.radius.pill,
    height: 56,
    justifyContent: 'center',
    width: 56,
  },
  guestText: {
    color: theme.colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  guestTitle: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  helperText: {
    color: theme.colors.textMuted,
    fontSize: 13,
  },
  inboxCard: {
    overflow: 'hidden',
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  page: {
    alignSelf: 'center',
    backgroundColor: theme.colors.background,
    flex: 1,
    maxWidth: 430,
    paddingHorizontal: 16,
    width: '100%',
  },
  previewText: {
    color: theme.colors.textMuted,
    fontSize: 14,
    lineHeight: 18,
  },
  roomAside: {
    alignItems: 'flex-end',
    gap: 6,
  },
  roomAvatar: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: theme.colors.surfaceLow,
    borderRadius: 18,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  roomHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
  },
  roomIdentity: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  roomMain: {
    flex: 1,
    gap: 4,
  },
  roomMeta: {
    color: theme.colors.textSoft,
    fontSize: 13,
    lineHeight: 18,
  },
  roomRow: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  roomRowBorder: {
    borderBottomColor: theme.colors.ghostBorder,
    borderBottomWidth: 1,
  },
  roomRowPressed: {
    backgroundColor: theme.colors.surfaceLow,
  },
  unreadBadge: {
    backgroundColor: theme.colors.primary,
    borderRadius: 999,
    color: theme.colors.white,
    fontSize: 11,
    fontWeight: '800',
    minWidth: 20,
    overflow: 'hidden',
    paddingHorizontal: 7,
    paddingVertical: 3,
    textAlign: 'center',
  },
  roomTime: {
    color: theme.colors.textSoft,
    fontSize: 12,
    fontWeight: '700',
  },
  roomTitle: {
    color: theme.colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  safeArea: {
    backgroundColor: theme.colors.background,
    flex: 1,
  },
});
