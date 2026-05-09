import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { fetchAdminSupportTickets, resolveAdminSupportTicket } from '@/entities/support/api/support-ticket-api';
import type { SupportTicket, SupportTicketStatus } from '@/entities/support/model/support-ticket';
import { authenticatedRequestWithRefresh } from '@/features/auth/api/auth-api';
import { useAuth } from '@/features/auth/providers/auth-provider';
import { getDisplayErrorMessage } from '@/shared/api/client';
import { appRoutes } from '@/shared/config/routes';
import { theme } from '@/shared/config/theme';
import { formatKoreanDateTime } from '@/shared/lib/display-labels';
import { navigateBackOrReplace } from '@/shared/lib/navigation';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { LoadingState } from '@/shared/ui/loading-state';
import { Screen } from '@/shared/ui/screen';
import { ScreenHeader } from '@/shared/ui/screen-header';
import { StatusStateCard } from '@/shared/ui/status-state-card';

const statusFilters: { label: string; value?: SupportTicketStatus }[] = [
  { label: '전체' },
  { label: '미처리', value: 'OPEN' },
  { label: '처리 완료', value: 'RESOLVED' },
];

export default function AdminSupportTicketsScreen() {
  const { clearSession, isHydrated, isLoggedIn, session, setSession } = useAuth();
  const [status, setStatus] = useState<SupportTicketStatus | undefined>('OPEN');
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryIndex, setRetryIndex] = useState(0);
  const [resolvingId, setResolvingId] = useState<number | null>(null);
  const isAdmin = session?.user.role === 'ADMIN';

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    if (!isLoggedIn || !session) {
      router.replace(`${appRoutes.authLogin}?returnTo=${encodeURIComponent('/admin/support-tickets')}`);
      return;
    }

    if (!isAdmin) {
      router.replace(appRoutes.home);
    }
  }, [isAdmin, isHydrated, isLoggedIn, session]);

  useEffect(() => {
    if (!session || !isAdmin) {
      return;
    }

    let active = true;

    async function load() {
      setLoading(true);
      setErrorMessage(null);

      try {
        const response = await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
          fetchAdminSupportTickets(accessToken, { status }), clearSession,
        );
        if (active) {
          setTickets(response.content);
        }
      } catch (error) {
        if (active) {
          setErrorMessage(getDisplayErrorMessage(error, '문의 목록을 불러오지 못했습니다.', {
            forbidden: '고객지원 문의를 볼 권한이 없습니다.',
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
  }, [clearSession, isAdmin, retryIndex, session, setSession, status]);

  const resolveTicket = async (ticket: SupportTicket) => {
    if (!session || resolvingId !== null || ticket.status === 'RESOLVED') {
      return;
    }

    setResolvingId(ticket.id);
    setErrorMessage(null);

    try {
      const resolved = await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
        resolveAdminSupportTicket(accessToken, ticket.id), clearSession,
      );
      setTickets((current) => current.map((item) => (item.id === resolved.id ? resolved : item)));
    } catch (error) {
      setErrorMessage(getDisplayErrorMessage(error, '문의를 처리 완료로 바꾸지 못했습니다.'));
    } finally {
      setResolvingId(null);
    }
  };

  if (!isHydrated || !isLoggedIn || !isAdmin) {
    return null;
  }

  return (
    <Screen active="more">
      <ScreenHeader onPressBack={() => navigateBackOrReplace(appRoutes.more)} title="고객지원 운영" />

      <View style={styles.filterRow}>
        {statusFilters.map((item) => (
          <Button
            key={item.label}
            onPress={() => setStatus(item.value)}
            text={item.label}
            variant={status === item.value ? 'primary' : 'secondary'}
          />
        ))}
      </View>

      {loading ? <LoadingState message="문의 목록을 불러오는 중입니다." /> : null}
      {errorMessage ? (
        <StatusStateCard
          description={errorMessage}
          footer={<Button onPress={() => setRetryIndex((value) => value + 1)} text="다시 시도" />}
          title="문의 목록을 불러오지 못했습니다."
          tone="error"
        />
      ) : null}

      {!loading && tickets.length === 0 ? (
        <StatusStateCard description="현재 조건에 맞는 문의가 없습니다." title="처리할 문의가 없습니다." />
      ) : null}

      <View style={styles.list}>
        {tickets.map((ticket) => (
          <Card key={ticket.id} style={styles.ticketCard}>
            <View style={styles.ticketHeader}>
              <Text style={styles.ticketTitle}>{ticket.category} 문의</Text>
              <Text style={styles.ticketStatus}>{ticket.status === 'OPEN' ? '미처리' : '처리 완료'}</Text>
            </View>
            <Text style={styles.ticketMeta}>{ticket.contactPhone} · {formatKoreanDateTime(ticket.createdAt)}</Text>
            <Text style={styles.ticketMessage}>{ticket.message}</Text>
            <Button
              disabled={ticket.status === 'RESOLVED'}
              loading={resolvingId === ticket.id}
              onPress={() => void resolveTicket(ticket)}
              text={ticket.status === 'OPEN' ? '처리 완료' : '완료됨'}
              variant="secondary"
            />
          </Card>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  errorText: {
    color: theme.colors.errorContainer,
    fontSize: 13,
    lineHeight: 19,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  list: {
    gap: 12,
  },
  ticketCard: {
    gap: 10,
  },
  ticketHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  ticketMessage: {
    color: theme.colors.text,
    fontSize: 14,
    lineHeight: 21,
  },
  ticketMeta: {
    color: theme.colors.textSoft,
    fontSize: 12,
    lineHeight: 18,
  },
  ticketStatus: {
    color: theme.colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  ticketTitle: {
    color: theme.colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
});
