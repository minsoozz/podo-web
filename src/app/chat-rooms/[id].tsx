import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  closeChatRoom,
  getChatRoom,
  listChatMessages,
} from '@/entities/chat/api/chat-api';
import type { ChatMessage, ChatRoom, ChatRoomStatusChanged } from '@/entities/chat/model/chat';
import { authenticatedRequestWithRefresh } from '@/features/auth/api/auth-api';
import { useAuth } from '@/features/auth/providers/auth-provider';
import { ApiRequestError } from '@/shared/api/client';
import { theme } from '@/shared/config/theme';
import { appRoutes } from '@/shared/config/routes';
import {
  formatChatTimestamp,
  formatKoreanDateTime,
  formatMessageTime,
  getChatRoomReadOnlyReason,
  getChatRoomStatusLabel,
  getChatRoomStatusTone,
} from '@/shared/lib/display-labels';
import { navigateBackOrReplace } from '@/shared/lib/navigation';
import { StompSubscriptionClient } from '@/shared/lib/stomp-client';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { ScreenHeader } from '@/shared/ui/screen-header';
import { StatusChip } from '@/shared/ui/status-chip';

function buildCurrentChatPath(roomId: number) {
  return `/chat-rooms/${roomId}`;
}

function createClientMessageId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }

  return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

interface PendingChatMessage {
  clientMessageId: string;
  content: string;
  state: 'pending' | 'failed';
}

type ChatSocketState = 'connecting' | 'connected' | 'disconnected';
type ChatSyncStatus = 'idle' | 'running' | 'success' | 'error';

interface ChatRoomTestSnapshot {
  messageIds: number[];
  pendingClientMessageIds: string[];
  roomId: number | null;
  socketError: string | null;
  socketState: ChatSocketState;
  syncError: string | null;
  syncRunId: number;
  syncStatus: ChatSyncStatus;
}

interface ChatRoomTestController {
  failNextSend: () => void;
  getSnapshot: () => ChatRoomTestSnapshot;
  pauseSocket: () => void;
  resumeSocket: () => void;
  waitForNextSync: (previousRunId: number, timeoutMs?: number) => Promise<ChatRoomTestSnapshot>;
  waitForSocketState: (state: ChatSocketState, timeoutMs?: number) => Promise<ChatRoomTestSnapshot>;
}

function waitForTestCondition(
  readSnapshot: () => ChatRoomTestSnapshot,
  predicate: (snapshot: ChatRoomTestSnapshot) => boolean,
  timeoutMs = 5_000,
) {
  return new Promise<ChatRoomTestSnapshot>((resolve, reject) => {
    const startedAt = Date.now();

    const poll = () => {
      const snapshot = readSnapshot();
      if (predicate(snapshot)) {
        resolve(snapshot);
        return;
      }

      if (Date.now() - startedAt >= timeoutMs) {
        reject(new Error(`chat test hook timeout after ${timeoutMs}ms`));
        return;
      }

      setTimeout(poll, 50);
    };

    poll();
  });
}

export default function ChatRoomDetailScreen() {
  const { clearSession, isHydrated, isLoggedIn, session, setSession } = useAuth();
  const params = useLocalSearchParams<{ id: string }>();
  const roomId = Number(params.id);
  const [room, setRoom] = useState<ChatRoom | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [nextCursor, setNextCursor] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [screenState, setScreenState] = useState<'ready' | 'forbidden' | 'not-found' | 'invalid-room' | 'error'>('ready');
  const [loadingMore, setLoadingMore] = useState(false);
  const [closing, setClosing] = useState(false);
  const [socketState, setSocketState] = useState<ChatSocketState>('connecting');
  const [socketError, setSocketError] = useState<string | null>(null);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);
  const [pendingMessages, setPendingMessages] = useState<PendingChatMessage[]>([]);
  const [socketRetryNonce, setSocketRetryNonce] = useState(0);
  const clientRef = useRef<StompSubscriptionClient<ChatMessage> | null>(null);
  const scrollRef = useRef<ScrollView | null>(null);
  const pendingMessageRef = useRef<{ clientMessageId: string; content: string } | null>(null);
  const pendingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  const socketStateRef = useRef<ChatSocketState>('connecting');
  const socketErrorRef = useRef<string | null>(null);
  const pendingMessagesRef = useRef<PendingChatMessage[]>([]);
  const failNextSendRef = useRef(false);
  const reconnectPausedRef = useRef(false);
  const syncRunIdRef = useRef(0);
  const syncStatusRef = useRef<{
    error: string | null;
    runId: number;
    status: ChatSyncStatus;
  }>({
    error: null,
    runId: 0,
    status: 'idle',
  });

  const canSend = Boolean(room?.canSendMessages && socketState === 'connected');
  const hasPendingSend = pendingMessages.some((message) => message.state === 'pending');
  const accessToken = session?.accessToken;
  const currentRoomId = room?.id;
  const returnTo = useMemo(() => (
    Number.isNaN(roomId) ? '/chat-rooms' : buildCurrentChatPath(roomId)
  ), [roomId]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    socketStateRef.current = socketState;
  }, [socketState]);

  useEffect(() => {
    socketErrorRef.current = socketError;
  }, [socketError]);

  useEffect(() => {
    pendingMessagesRef.current = pendingMessages;
  }, [pendingMessages]);

  const readTestSnapshot = useCallback((): ChatRoomTestSnapshot => ({
    messageIds: messagesRef.current.map((message) => message.id),
    pendingClientMessageIds: pendingMessagesRef.current.map((message) => message.clientMessageId),
    roomId: room?.id ?? null,
    socketError: socketErrorRef.current,
    socketState: socketStateRef.current,
    syncError: syncStatusRef.current.error,
    syncRunId: syncStatusRef.current.runId,
    syncStatus: syncStatusRef.current.status,
  }), [room?.id]);

  const scheduleReconnect = useCallback((delayMs = 1_500) => {
    if (reconnectPausedRef.current) {
      return;
    }

    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }

    reconnectTimeoutRef.current = setTimeout(() => {
      setSocketRetryNonce((current) => current + 1);
    }, delayMs);
  }, []);

  const restorePendingMessage = (message: string) => {
    if (pendingTimeoutRef.current) {
      clearTimeout(pendingTimeoutRef.current);
      pendingTimeoutRef.current = null;
    }

    const pendingMessage = pendingMessageRef.current;

    if (pendingMessage) {
      setLastFailedMessage(pendingMessage.content);
      setPendingMessages((current) =>
        current.map((entry) =>
          entry.clientMessageId === pendingMessage.clientMessageId
            ? { ...entry, state: 'failed' }
            : entry,
        ),
      );
      setDraft((current) => (current.trim() ? current : pendingMessage.content));
      pendingMessageRef.current = null;
    }

    setSocketError(message);
  };

  const mergeMessages = useCallback((nextMessages: ChatMessage[]) => {
    setMessages((current) => {
      const messageById = new Map<number, ChatMessage>();
      for (const message of current) {
        messageById.set(message.id, message);
      }
      for (const message of nextMessages) {
        messageById.set(message.id, message);
      }
      return Array.from(messageById.values()).sort((left, right) => left.id - right.id);
    });

    const receivedClientIds = new Set(nextMessages.map((message) => message.clientMessageId).filter(Boolean));
    if (receivedClientIds.size > 0) {
      setPendingMessages((current) => current.filter((entry) => !receivedClientIds.has(entry.clientMessageId)));
    }
  }, []);

  const applyRoomStatus = useCallback((statusChanged: ChatRoomStatusChanged) => {
    if (statusChanged.roomId !== currentRoomId) {
      return;
    }

    setRoom((current) => current ? {
      ...current,
      canSendMessages: statusChanged.canSendMessages,
      lastMessageAt: statusChanged.lastMessageAt,
      lastMessagePreview: statusChanged.lastMessagePreview,
      status: statusChanged.status,
      updatedAt: statusChanged.updatedAt,
    } : current);

    if (!statusChanged.canSendMessages) {
      setSocketError(null);
    }
  }, [currentRoomId]);

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    if (!isLoggedIn || !session) {
      router.replace(`/auth/login?returnTo=${encodeURIComponent(returnTo)}`);
    }
  }, [isHydrated, isLoggedIn, returnTo, session]);

  useEffect(() => {
    if (!session) {
      setLoading(false);
      return;
    }

    const activeSession = session;

    if (Number.isNaN(roomId)) {
      setRoom(null);
      setMessages([]);
      setNextCursor(null);
      setScreenState('invalid-room');
      setError('잘못된 채팅방 경로입니다.');
      setLoading(false);
      return;
    }

    let active = true;

    async function loadInitial() {
      setLoading(true);
      setError(null);
      setScreenState('ready');

      try {
        const roomResult = await authenticatedRequestWithRefresh<ChatRoom>(
          activeSession,
          setSession,
          (accessToken) => getChatRoom(roomId, accessToken),
          clearSession,
        );
        const messagesResult = await authenticatedRequestWithRefresh(
          activeSession,
          setSession,
          (accessToken) => listChatMessages(roomId, accessToken),
          clearSession,
        );

        if (!active) {
          return;
        }

        setRoom({ ...roomResult, unreadCount: 0 });
        setMessages(messagesResult.content);
        setNextCursor(messagesResult.nextCursor ?? null);
      } catch (loadError) {
        if (active) {
          setRoom(null);
          setMessages([]);
          setNextCursor(null);

          if (loadError instanceof ApiRequestError && loadError.status === 403) {
            setScreenState('forbidden');
            setError('참여 중인 채팅방만 확인할 수 있습니다.');
            return;
          }

          if (loadError instanceof ApiRequestError && loadError.status === 404) {
            setScreenState('not-found');
            setError('채팅방을 찾을 수 없습니다.');
            return;
          }

          setScreenState('error');
          setError(loadError instanceof Error ? loadError.message : '채팅방을 불러오지 못했습니다.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadInitial();

    return () => {
      active = false;
    };
  }, [clearSession, roomId, session, setSession]);

  const syncMessagesAfterLatest = useCallback(async () => {
    if (!session || Number.isNaN(roomId)) {
      return;
    }

    const syncRunId = syncRunIdRef.current + 1;
    syncRunIdRef.current = syncRunId;
    syncStatusRef.current = {
      error: null,
      runId: syncRunId,
      status: 'running',
    };
    const latestMessageId = messagesRef.current.reduce((max, message) => Math.max(max, message.id), 0);

    try {
      const result = await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
        listChatMessages(roomId, accessToken, latestMessageId > 0
          ? { afterMessageId: latestMessageId, size: 100 }
          : { size: 100 }), clearSession,
      );
      if (result.content.length > 0) {
        mergeMessages(result.content);
      }
      syncStatusRef.current = {
        error: null,
        runId: syncRunId,
        status: 'success',
      };
    } catch {
      const syncError = '재연결 후 메시지 동기화에 실패했습니다. 새로고침하면 최신 대화를 다시 불러옵니다.';
      syncStatusRef.current = {
        error: syncError,
        runId: syncRunId,
        status: 'error',
      };
      setSocketError(syncError);
    }
  }, [clearSession, mergeMessages, roomId, session, setSession]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const isLocalBrowser = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (process.env.NODE_ENV === 'production' && !isLocalBrowser) {
      return;
    }

    const testWindow = window as typeof window & {
      __seatExchangeChatTest?: ChatRoomTestController;
    };

    testWindow.__seatExchangeChatTest = {
      failNextSend: () => {
        failNextSendRef.current = true;
      },
      getSnapshot: readTestSnapshot,
      pauseSocket: () => {
        reconnectPausedRef.current = true;
        if (reconnectTimeoutRef.current) {
          clearTimeout(reconnectTimeoutRef.current);
          reconnectTimeoutRef.current = null;
        }
        clientRef.current?.disconnect();
      },
      resumeSocket: () => {
        reconnectPausedRef.current = false;
        setSocketRetryNonce((current) => current + 1);
      },
      waitForNextSync: (previousRunId, timeoutMs) => waitForTestCondition(
        readTestSnapshot,
        (snapshot) => snapshot.syncRunId > previousRunId && snapshot.syncStatus !== 'running',
        timeoutMs,
      ),
      waitForSocketState: (state, timeoutMs) => waitForTestCondition(
        readTestSnapshot,
        (snapshot) => snapshot.socketState === state,
        timeoutMs,
      ),
    };

    return () => {
      if (testWindow.__seatExchangeChatTest?.getSnapshot === readTestSnapshot) {
        delete testWindow.__seatExchangeChatTest;
      }
    };
  }, [readTestSnapshot]);

  useEffect(() => {
    if (!currentRoomId || !accessToken || Number.isNaN(roomId)) {
      return;
    }

    setSocketState('connecting');
    setSocketError(null);
    let active = true;

    const client = new StompSubscriptionClient<ChatMessage>({
      accessToken,
      onConnect: () => {
        setSocketState('connected');
        setSocketError(null);
        void syncMessagesAfterLatest();
      },
      onDisconnect: () => {
        if (!active) {
          return;
        }
        setSocketState('disconnected');
        if (pendingMessageRef.current) {
          restorePendingMessage('실시간 연결이 끊겨 메시지를 전송하지 못했습니다. 내용을 보존했습니다.');
        }
        scheduleReconnect();
      },
      onError: (message) => {
        if (!active) {
          return;
        }
        setSocketState('disconnected');
        restorePendingMessage(message);
        scheduleReconnect();
      },
      onMessage: (message) => {
        if (pendingMessageRef.current?.clientMessageId === message.clientMessageId) {
          if (pendingTimeoutRef.current) {
            clearTimeout(pendingTimeoutRef.current);
            pendingTimeoutRef.current = null;
          }
          pendingMessageRef.current = null;
          setLastFailedMessage(null);
        }

        mergeMessages([message]);
        setRoom((current) => current ? {
          ...current,
          lastMessageAt: message.sentAt,
          lastMessagePreview: message.content,
        } : current);
        requestAnimationFrame(() => {
          scrollRef.current?.scrollToEnd({ animated: true });
        });
      },
      additionalSubscriptions: [
        {
          onMessage: (message) => applyRoomStatus(message as ChatRoomStatusChanged),
          topic: `/topic/chat-rooms/${currentRoomId}/status`,
        },
      ],
      topic: `/topic/chat-rooms/${currentRoomId}`,
    });

    clientRef.current = client;

    return () => {
      active = false;
      if (pendingTimeoutRef.current) {
        clearTimeout(pendingTimeoutRef.current);
        pendingTimeoutRef.current = null;
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
      client.disconnect();
      clientRef.current = null;
    };
  }, [accessToken, applyRoomStatus, currentRoomId, mergeMessages, roomId, scheduleReconnect, socketRetryNonce, syncMessagesAfterLatest]);

  useEffect(() => {
    if (loading || (messages.length === 0 && pendingMessages.length === 0)) {
      return;
    }

    requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated: false });
    });
  }, [loading, messages.length, pendingMessages.length]);

  const loadOlderMessages = async () => {
    if (!session || !nextCursor || loadingMore) {
      return;
    }

    setLoadingMore(true);
    setError(null);

    try {
      const result = await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
        listChatMessages(roomId, accessToken, { beforeMessageId: nextCursor, size: 50 }), clearSession,
      );

      setMessages((current) => [...result.content, ...current]);
      setNextCursor(result.nextCursor ?? null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : '이전 메시지를 불러오지 못했습니다.');
    } finally {
      setLoadingMore(false);
    }
  };

  const sendMessage = (content: string, existingClientMessageId?: string) => {
    const nextContent = content.trim();

    if (!nextContent || !room || !canSend || !clientRef.current || hasPendingSend) {
      return;
    }

    const clientMessageId = existingClientMessageId ?? createClientMessageId();
    pendingMessageRef.current = {
      clientMessageId,
      content: nextContent,
    };
    setPendingMessages((current) => {
      if (current.some((entry) => entry.clientMessageId === clientMessageId)) {
        return current.map((entry) =>
          entry.clientMessageId === clientMessageId
            ? { ...entry, state: 'pending' }
            : entry,
        );
      }
      return [...current, { clientMessageId, content: nextContent, state: 'pending' }];
    });
    setSocketError(null);
    setLastFailedMessage(null);
    setDraft('');
    if (pendingTimeoutRef.current) {
      clearTimeout(pendingTimeoutRef.current);
    }
    pendingTimeoutRef.current = setTimeout(() => {
      restorePendingMessage('전송 확인이 지연되고 있습니다. 내용을 보존했으니 다시 연결하거나 재전송해 주세요.');
    }, 6000);

    if (failNextSendRef.current) {
      failNextSendRef.current = false;
      restorePendingMessage('테스트 전송 실패가 발생했습니다. 내용을 보존했고 재전송할 수 있습니다.');
      return;
    }

    try {
      clientRef.current.send(`/app/chat-rooms/${room.id}/messages`, {
        clientMessageId,
        content: nextContent,
      });
    } catch (sendError) {
      restorePendingMessage(sendError instanceof Error ? sendError.message : '메시지를 전송하지 못했습니다.');
    }
  };

  const handleSend = () => {
    sendMessage(draft);
  };

  const handleRetrySend = () => {
    const failedMessage = pendingMessages.find((message) => message.state === 'failed');

    if (!failedMessage && !lastFailedMessage) {
      return;
    }

    if (!canSend) {
      setDraft(failedMessage?.content ?? lastFailedMessage ?? '');
      setSocketError('실시간 연결이 복구된 뒤 재전송할 수 있습니다. 먼저 다시 연결해 주세요.');
      return;
    }

    if (failedMessage) {
      sendMessage(failedMessage.content, failedMessage.clientMessageId);
      return;
    }

    sendMessage(lastFailedMessage ?? '');
  };

  const handleCloseRoom = async () => {
    if (!session || !room || closing) {
      return;
    }

    setClosing(true);
    setError(null);

    try {
      const result = await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
        closeChatRoom(room.id, accessToken), clearSession,
      );

      setRoom(result);
    } catch (closeError) {
      setError(closeError instanceof Error ? closeError.message : '채팅방을 종료하지 못했습니다.');
    } finally {
      setClosing(false);
    }
  };

  if (!isHydrated) {
    return null;
  }

  if (!isLoggedIn || !session) {
    return null;
  }

  if (!loading && screenState !== 'ready') {
    const title = screenState === 'forbidden'
      ? '접근할 수 없는 채팅방입니다.'
      : screenState === 'invalid-room'
        ? '잘못된 채팅방 경로입니다.'
      : screenState === 'not-found'
        ? '채팅방을 찾을 수 없습니다.'
        : '채팅방을 불러오지 못했습니다.';
    const description = screenState === 'forbidden'
      ? '참여 중인 채팅방만 열 수 있습니다. 내 채팅 목록에서 다시 확인해 주세요.'
      : screenState === 'invalid-room'
        ? '채팅방 주소가 올바르지 않습니다. 내 채팅 목록에서 다시 진입해 주세요.'
      : screenState === 'not-found'
        ? '방이 삭제됐거나 잘못된 경로로 접근했습니다. 내 채팅 목록에서 다시 진입해 주세요.'
        : (error ?? '잠시 후 다시 시도해 주세요.');

    return (
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <View style={styles.page}>
          <ScreenHeader onPressBack={() => router.replace('/chat-rooms')} title="채팅" />
          <Card style={styles.stateCard} tone="soft">
            <Ionicons color={theme.colors.primary} name="chatbubble-ellipses-outline" size={28} />
            <Text style={styles.stateTitle}>{title}</Text>
            <Text style={styles.stateDescription}>{description}</Text>
            <Button onPress={() => router.replace('/chat-rooms')} text="내 채팅 목록으로 이동" />
          </Card>
        </View>
      </SafeAreaView>
    );
  }

  const readOnlyReason = room ? getChatRoomReadOnlyReason(room.status) : '';
  const readOnlyDetail = room?.status === 'CLOSED'
    ? '채팅방이 종료 상태라 이전 대화만 확인할 수 있습니다.'
    : room?.status === 'READ_ONLY'
      ? '연결된 교환글이 매칭 완료, 취소, 만료 중 하나의 종료 상태입니다.'
      : '';

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.safeArea}
      >
        <View style={styles.page}>
          <ScreenHeader
            actionLabel={room?.canSendMessages ? '협의 종료' : undefined}
            onPressAction={() => void handleCloseRoom()}
            onPressBack={() => navigateBackOrReplace(appRoutes.chatRooms)}
            subtitle={room ? `${room.counterpart.nickname}님과 교환 조건을 협의 중입니다.` : '채팅방 정보를 불러오는 중입니다.'}
            title={room?.exchangeRequest.eventName ?? '채팅'}
          />

          {room ? (
            <Card style={styles.summaryCard} tone="soft">
              <View style={styles.summaryHeader}>
                <View style={styles.summaryLead}>
                  <View style={styles.summaryAvatar}>
                    <Ionicons color={theme.colors.primary} name="chatbubble-ellipses-outline" size={18} />
                  </View>
                  <View style={styles.summaryIdentity}>
                    <Text style={styles.summaryTitle}>{room.counterpart.nickname}</Text>
                    <Text numberOfLines={1} style={styles.summaryEvent}>{room.exchangeRequest.eventName}</Text>
                  </View>
                </View>
                <View style={styles.summaryAside}>
                  <StatusChip label={getChatRoomStatusLabel(room.status)} tone={getChatRoomStatusTone(room.status)} />
                  <Text style={styles.summaryTime}>{formatChatTimestamp(room.updatedAt)}</Text>
                </View>
              </View>
              <Text style={styles.summaryMeta}>
                공연 일시 {formatKoreanDateTime(room.exchangeRequest.eventDateTime)}
              </Text>
              <Text style={styles.summaryMeta}>
                좌석 {room.exchangeRequest.venueSection} / {room.exchangeRequest.seatRow} / {room.exchangeRequest.seatNumber}
              </Text>
            </Card>
          ) : null}

          {room && !room.canSendMessages ? (
            <View style={styles.bannerReadOnly}>
              <Ionicons color={theme.colors.warningStrongText} name="lock-closed-outline" size={16} />
              <View style={styles.bannerBody}>
                <Text style={styles.bannerReadOnlyText}>{readOnlyReason}</Text>
                {readOnlyDetail ? <Text style={styles.bannerReadOnlySubtext}>{readOnlyDetail}</Text> : null}
              </View>
            </View>
          ) : null}

          {room?.canSendMessages && socketState !== 'connected' ? (
            <View style={styles.bannerNeutral}>
              <ActivityIndicator color={theme.colors.primary} size="small" />
              <View style={styles.bannerBody}>
                <Text style={styles.bannerNeutralText}>
                  {socketError ?? '실시간 연결을 준비하고 있습니다. 연결 후 메시지를 보낼 수 있습니다.'}
                </Text>
                <View style={styles.bannerActionRow}>
                  <Pressable onPress={() => setSocketRetryNonce((current) => current + 1)} style={styles.bannerRetryButton}>
                    <Text style={styles.bannerRetryButtonText}>다시 연결</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ) : null}

          {room?.canSendMessages && lastFailedMessage ? (
            <View style={styles.bannerNeutral}>
              <Ionicons color={theme.colors.primary} name="refresh-outline" size={16} />
              <View style={styles.bannerBody}>
                <Text style={styles.bannerNeutralText}>전송에 실패했습니다. 내용을 보존했고 다시 보낼 수 있습니다.</Text>
                <View style={styles.bannerActionRow}>
                  {canSend ? (
                    <Pressable onPress={handleRetrySend} style={styles.bannerRetryButton}>
                      <Text style={styles.bannerRetryButtonText}>재전송</Text>
                    </Pressable>
                  ) : null}
                  <Pressable onPress={() => setDraft(lastFailedMessage)} style={styles.bannerRetryButtonSecondary}>
                    <Text style={styles.bannerRetryButtonSecondaryText}>{canSend ? '입력창에 복원' : '입력창에 보존'}</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ) : null}

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <View style={styles.messagesWrap}>
            {loading ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator color={theme.colors.primary} />
                <Text style={styles.loadingText}>채팅 내역을 불러오는 중입니다.</Text>
              </View>
            ) : (
              <ScrollView
                contentContainerStyle={styles.messageList}
                ref={scrollRef}
              >
                {nextCursor ? (
                  <Pressable onPress={() => void loadOlderMessages()} style={styles.loadMoreButton}>
                    <Text style={styles.loadMoreText}>{loadingMore ? '불러오는 중...' : '이전 메시지 더 보기'}</Text>
                  </Pressable>
                ) : null}

                {messages.length === 0 ? (
                  <Card style={styles.emptyMessages} tone="soft">
                    <Text style={styles.emptyMessagesTitle}>아직 대화가 없습니다.</Text>
                    <Text style={styles.emptyMessagesText}>좌석 조건, 일정, 거래 방식을 차분하게 협의해보세요.</Text>
                  </Card>
                ) : null}

                {messages.map((message) => {
                  const mine = message.sender.id === session.user.id;

                  return (
                    <View key={message.id} style={[styles.messageRow, mine ? styles.messageRowMine : null]}>
                      {!mine ? <Text style={styles.senderName}>{message.sender.nickname}</Text> : null}
                      <View style={[
                        styles.messageBubble,
                        mine ? styles.messageBubbleMine : null,
                        message.type === 'SYSTEM' ? styles.messageBubbleSystem : null,
                      ]}
                      >
                        <Text style={[
                          styles.messageText,
                          mine ? styles.messageTextMine : null,
                          message.type === 'SYSTEM' ? styles.messageTextSystem : null,
                        ]}
                        >
                          {message.content}
                        </Text>
                      </View>
                      <Text style={styles.messageTime}>{formatMessageTime(message.sentAt)}</Text>
                    </View>
                  );
                })}
                {pendingMessages.map((message) => (
                  <View key={message.clientMessageId} style={[styles.messageRow, styles.messageRowMine]}>
                    <View style={[
                      styles.messageBubble,
                      styles.messageBubbleMine,
                      message.state === 'failed' ? styles.messageBubbleFailed : null,
                    ]}
                    >
                      <Text style={[styles.messageText, styles.messageTextMine]}>{message.content}</Text>
                    </View>
                    <Text style={[
                      styles.messageTime,
                      message.state === 'failed' ? styles.messageFailedTime : null,
                    ]}
                    >
                      {message.state === 'pending' ? '전송 중' : '전송 실패'}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>

          <View style={[styles.composer, !room?.canSendMessages ? styles.composerDisabled : null]}>
            <TextInput
              editable={canSend && !hasPendingSend}
              multiline
              onChangeText={setDraft}
              placeholder={room?.canSendMessages ? '메시지를 입력하세요' : '읽기 전용 채팅방입니다'}
              placeholderTextColor={theme.colors.textSoft}
              style={styles.input}
              value={draft}
            />
            <Pressable disabled={!draft.trim() || !canSend || hasPendingSend} onPress={handleSend} style={[
              styles.sendButton,
              !draft.trim() || !canSend || hasPendingSend ? styles.sendButtonDisabled : null,
            ]}
            accessibilityLabel="메시지 보내기"
            accessibilityRole="button"
            testID="chat-send-button"
            >
              <Ionicons color={theme.colors.white} name="arrow-up" size={18} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bannerNeutral: {
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceLow,
    borderRadius: theme.radius.md,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  bannerBody: {
    flex: 1,
    gap: 2,
  },
  bannerNeutralText: {
    color: theme.colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  bannerActionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  bannerReadOnly: {
    alignItems: 'center',
    backgroundColor: theme.colors.warningSurface,
    borderRadius: theme.radius.md,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  bannerReadOnlyText: {
    color: theme.colors.warningStrongText,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  bannerReadOnlySubtext: {
    color: theme.colors.warningStrongText,
    fontSize: 12,
    lineHeight: 16,
  },
  bannerRetryButton: {
    borderBottomColor: theme.colors.primaryDim,
    borderBottomWidth: 1,
    paddingVertical: 2,
  },
  bannerRetryButtonSecondary: {
    borderBottomColor: theme.colors.border,
    borderBottomWidth: 1,
    paddingVertical: 2,
  },
  bannerRetryButtonSecondaryText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  bannerRetryButtonText: {
    color: theme.colors.primaryDim,
    fontSize: 12,
    fontWeight: '700',
  },
  composer: {
    alignItems: 'flex-end',
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.ghostBorder,
    borderRadius: theme.radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
    padding: 12,
  },
  composerDisabled: {
    opacity: 0.8,
  },
  emptyMessages: {
    gap: 6,
  },
  emptyMessagesText: {
    color: theme.colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  emptyMessagesTitle: {
    color: theme.colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  errorText: {
    color: theme.colors.errorContainer,
    fontSize: 13,
    lineHeight: 18,
  },
  input: {
    color: theme.colors.text,
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    maxHeight: 108,
    minHeight: 44,
    paddingHorizontal: 4,
    paddingTop: 10,
  },
  loadMoreButton: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: theme.colors.surfaceLow,
    borderRadius: theme.radius.pill,
    justifyContent: 'center',
    minHeight: 34,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  loadMoreText: {
    color: theme.colors.primary,
    fontSize: 12,
    fontWeight: '800',
  },
  loadingBox: {
    alignItems: 'center',
    gap: 8,
    paddingTop: 24,
  },
  loadingText: {
    color: theme.colors.textMuted,
    fontSize: 13,
  },
  messageBubble: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.lg,
    maxWidth: '86%',
    paddingHorizontal: 14,
    paddingVertical: 12,
    ...theme.shadow.ghost,
  },
  messageBubbleMine: {
    backgroundColor: theme.colors.primary,
  },
  messageBubbleFailed: {
    backgroundColor: theme.colors.danger,
  },
  messageBubbleSystem: {
    alignSelf: 'center',
    backgroundColor: theme.colors.secondaryContainer,
  },
  messageList: {
    gap: 12,
    paddingBottom: 18,
  },
  messageRow: {
    alignItems: 'flex-start',
    gap: 4,
  },
  messageRowMine: {
    alignItems: 'flex-end',
  },
  messagesWrap: {
    flex: 1,
    marginTop: 8,
  },
  messageText: {
    color: theme.colors.text,
    fontSize: 15,
    lineHeight: 21,
  },
  messageTextMine: {
    color: theme.colors.white,
  },
  messageTextSystem: {
    color: theme.colors.textMuted,
    textAlign: 'center',
  },
  messageTime: {
    color: theme.colors.textSoft,
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 4,
  },
  messageFailedTime: {
    color: theme.colors.errorContainer,
  },
  page: {
    alignSelf: 'center',
    backgroundColor: theme.colors.background,
    flex: 1,
    maxWidth: 430,
    paddingHorizontal: 16,
    width: '100%',
  },
  safeArea: {
    backgroundColor: theme.colors.background,
    flex: 1,
  },
  stateCard: {
    alignItems: 'center',
    gap: 12,
    marginTop: 24,
    paddingVertical: 24,
  },
  stateDescription: {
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
  sendButton: {
    alignItems: 'center',
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.pill,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  sendButtonDisabled: {
    backgroundColor: theme.colors.outlineVariant,
  },
  senderName: {
    color: theme.colors.textSoft,
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 4,
  },
  summaryCard: {
    gap: 8,
    marginTop: 18,
  },
  summaryAside: {
    alignItems: 'flex-end',
    gap: 8,
  },
  summaryAvatar: {
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceLow,
    borderRadius: 18,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  summaryEvent: {
    color: theme.colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  summaryHeader: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
  },
  summaryIdentity: {
    flex: 1,
    gap: 2,
  },
  summaryLead: {
    flex: 1,
    flexDirection: 'row',
    gap: 10,
  },
  summaryMeta: {
    color: theme.colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  summaryTime: {
    color: theme.colors.textSoft,
    fontSize: 12,
    fontWeight: '700',
  },
  summaryTitle: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
});
