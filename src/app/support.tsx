import { router, useLocalSearchParams } from 'expo-router';
import type { PropsWithChildren } from 'react';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { createSupportTicket, fetchMySupportTickets } from '@/entities/support/api/support-ticket-api';
import type { SupportTicket, SupportTicketCategory } from '@/entities/support/model/support-ticket';
import { authenticatedRequestWithRefresh } from '@/features/auth/api/auth-api';
import { useAuth } from '@/features/auth/providers/auth-provider';
import { getDisplayErrorMessage } from '@/shared/api/client';
import { appRoutes } from '@/shared/config/routes';
import { theme } from '@/shared/config/theme';
import { formatKoreanDateTime } from '@/shared/lib/display-labels';
import { navigateBackOrReplace, normalizeBackTarget, withBackTarget } from '@/shared/lib/navigation';
import { Button } from '@/shared/ui/button';
import { Screen } from '@/shared/ui/screen';
import { ScreenHeader } from '@/shared/ui/screen-header';

const supportCategories: { label: string; value: SupportTicketCategory }[] = [
  { label: '계정', value: 'ACCOUNT' },
  { label: '채팅', value: 'CHAT' },
  { label: '교환글', value: 'EXCHANGE' },
  { label: '기타', value: 'OTHER' },
];

export default function SupportScreen() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const { clearSession, isHydrated, isLoggedIn, session, setSession } = useAuth();
  const [category, setCategory] = useState<SupportTicketCategory>('ACCOUNT');
  const [contactPhone, setContactPhone] = useState(session?.user.phoneNumber ?? '');
  const [message, setMessage] = useState('');
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (session?.user.phoneNumber && !contactPhone) {
      setContactPhone(session.user.phoneNumber);
    }
  }, [contactPhone, session?.user.phoneNumber]);

  useEffect(() => {
    let active = true;

    async function loadTickets() {
      if (!session) {
        setTickets([]);
        return;
      }

      try {
        const response = await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
          fetchMySupportTickets(accessToken), clearSession,
        );
        if (active) {
          setTickets(response.content);
        }
      } catch {
        if (active) {
          setTickets([]);
        }
      }
    }

    if (isHydrated && isLoggedIn) {
      void loadTickets();
    }

    return () => {
      active = false;
    };
  }, [clearSession, isHydrated, isLoggedIn, session, setSession]);

  const normalizedPhone = contactPhone.replace(/[^0-9+]/g, '');
  const canSubmit =
    normalizedPhone.length >= 10 &&
    normalizedPhone.length <= 16 &&
    message.trim().length >= 10 &&
    message.trim().length <= 1000;
  const backTarget = normalizeBackTarget(from) ?? appRoutes.more;
  const currentRoute = from ? `${appRoutes.support}?from=${encodeURIComponent(from)}` : appRoutes.support;

  const submitTicket = async () => {
    if (!canSubmit || submitting) {
      return;
    }

    setSubmitting(true);
    setNotice(null);
    setErrorMessage(null);

    try {
      const request = {
        category,
        contactPhone: normalizedPhone,
        message: message.trim(),
      };
      const created = session
        ? await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
          createSupportTicket(request, accessToken), clearSession,
        )
        : await createSupportTicket(request);
      setTickets((current) => [created, ...current].slice(0, 5));
      setMessage('');
      setNotice('문의가 접수되었습니다.');
    } catch (error) {
      setErrorMessage(getDisplayErrorMessage(error, '문의를 접수하지 못했습니다.', {
        badRequest: '연락처와 문의 내용을 확인해 주세요.',
      }));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen active="more">
      <ScreenHeader onPressBack={() => navigateBackOrReplace(backTarget)} title="고객지원" />

      <SupportSection title="문의">
        <Text style={styles.helperText}>연락처와 상황만 남기면 됩니다. 비로그인 상태에서도 접수할 수 있습니다.</Text>
        <Text style={styles.fieldLabel}>문의 유형</Text>
        <View style={styles.categoryRow}>
          {supportCategories.map((item) => (
            <Pressable
              accessibilityLabel={`${item.label} 문의 선택`}
              accessibilityRole="button"
              accessibilityState={{ selected: category === item.value }}
              key={item.value}
              onPress={() => setCategory(item.value)}
              style={[styles.categoryChip, category === item.value && styles.categoryChipActive]}
            >
              <Text style={[styles.categoryChipText, category === item.value && styles.categoryChipTextActive]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.fieldLabel}>연락처</Text>
        <TextInput
          accessibilityLabel="연락 가능한 휴대폰 번호"
          keyboardType="phone-pad"
          onChangeText={(value) => {
            setContactPhone(value);
            setNotice(null);
            setErrorMessage(null);
          }}
          placeholder="연락 가능한 휴대폰 번호"
          placeholderTextColor={theme.colors.textSoft}
          style={styles.input}
          value={contactPhone}
        />
        <Text style={styles.fieldLabel}>문의 내용</Text>
        <TextInput
          accessibilityLabel="문의 내용"
          maxLength={1000}
          multiline
          onChangeText={(value) => {
            setMessage(value);
            setNotice(null);
            setErrorMessage(null);
          }}
          placeholder="문제가 생긴 화면, 기대한 동작, 실제 동작을 적어 주세요."
          placeholderTextColor={theme.colors.textSoft}
          style={[styles.input, styles.messageInput]}
          textAlignVertical="top"
          value={message}
        />
        <Text style={styles.helperText}>{message.length}/1000자</Text>
        {notice ? <Text style={styles.noticeText}>{notice}</Text> : null}
        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
        <Button
          disabled={!canSubmit || submitting}
          loading={submitting}
          onPress={() => void submitTicket()}
          text="문의 남기기"
        />
      </SupportSection>

      <SupportSection title="바로 확인">
        <ActionRow
          label="이용약관"
          onPress={() => router.push(withBackTarget(appRoutes.terms, currentRoute))}
          text="좌석 교환 이용 원칙과 운영 조치를 확인합니다."
        />
        <ActionRow
          label="개인정보 처리방침"
          onPress={() => router.push(withBackTarget(appRoutes.privacy, currentRoute))}
          text="수집 정보, 이용 목적, 탈퇴 후 보존 기준을 확인합니다."
        />
        <ActionRow
          label="운영정책"
          onPress={() => router.push(withBackTarget(appRoutes.operationsPolicy, currentRoute))}
          text="신고, 분쟁, 제재, 안전한 이용 기준을 확인합니다."
        />
        <ActionRow
          label="계정 설정"
          onPress={() => router.push(appRoutes.accountSettings)}
          text="휴대폰 번호와 로그인 상태를 확인합니다."
        />
        <ActionRow
          label="채팅 목록"
          onPress={() => router.push(appRoutes.chatRooms)}
          text="진행 중인 대화를 다시 확인합니다."
        />
        <ActionRow
          label="교환글 둘러보기"
          onPress={() => router.push(appRoutes.explore)}
          text="조건을 다시 설정해 교환글을 찾습니다."
        />
      </SupportSection>

      {isLoggedIn && tickets.length > 0 ? (
        <SupportSection title="최근 문의">
          {tickets.map((ticket) => (
            <View key={ticket.id} style={styles.ticketRow}>
              <Text style={styles.infoTitle}>{supportCategories.find((item) => item.value === ticket.category)?.label ?? '문의'} 문의</Text>
              <Text style={styles.infoText}>{ticket.message}</Text>
              <Text style={styles.helperText}>
                {ticket.status === 'OPEN' ? '접수됨' : '처리 완료'} · {formatKoreanDateTime(ticket.createdAt)}
              </Text>
            </View>
          ))}
        </SupportSection>
      ) : null}

      <SupportSection title="이용 전 확인">
        <InfoRow title="개인정보 보호" text="연락처와 민감한 예매 정보는 필요한 범위만 공유하세요." />
        <InfoRow title="상태 확인" text="작성한 교환글은 내 교환 내역에서 확인하고, 어려우면 취소하세요." />
        <InfoRow title="조건 재확인" text="좌석, 공연일, 교환 조건은 채팅에서 한 번 더 확인하세요." />
      </SupportSection>
    </Screen>
  );
}

function SupportSection({ children, title }: PropsWithChildren<{ title: string }>) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

function ActionRow({ label, onPress, text }: { label: string; onPress: () => void; text: string }) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.actionRow, pressed ? styles.actionRowPressed : null]}
    >
      <View style={styles.actionCopy}>
        <Text style={styles.actionLabel}>{label}</Text>
        <Text style={styles.actionText}>{text}</Text>
      </View>
      <Text style={styles.actionArrow}>이동</Text>
    </Pressable>
  );
}

function InfoRow({ text, title }: { text: string; title: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoTitle}>{title}</Text>
      <Text style={styles.infoText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  actionArrow: {
    color: theme.colors.text,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
  },
  actionCopy: {
    flex: 1,
    gap: 2,
  },
  actionLabel: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 19,
  },
  actionRow: {
    alignItems: 'center',
    backgroundColor: theme.colors.background,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    minHeight: 54,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  actionRowPressed: {
    backgroundColor: theme.colors.surfaceLow,
    borderColor: theme.colors.textSoft,
  },
  actionText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  categoryChip: {
    backgroundColor: theme.colors.background,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  categoryChipActive: {
    backgroundColor: theme.colors.primaryContainer,
    borderColor: theme.colors.primary,
  },
  categoryChipText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 16,
  },
  categoryChipTextActive: {
    color: theme.colors.primaryDim,
  },
  categoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  errorText: {
    color: theme.colors.errorContainer,
    fontSize: 12,
    lineHeight: 18,
  },
  fieldLabel: {
    color: theme.colors.text,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 16,
  },
  helperText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  infoRow: {
    borderTopColor: theme.colors.border,
    borderTopWidth: 1,
    gap: 4,
    paddingTop: 12,
  },
  infoText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  infoTitle: {
    color: theme.colors.text,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  input: {
    backgroundColor: theme.colors.background,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    color: theme.colors.text,
    fontSize: 14,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  messageInput: {
    minHeight: 104,
  },
  noticeText: {
    color: theme.colors.successText,
    fontSize: 12,
    lineHeight: 18,
  },
  section: {
    backgroundColor: theme.colors.background,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    gap: 12,
    padding: 14,
  },
  sectionBody: {
    gap: 10,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
    lineHeight: 22,
  },
  ticketRow: {
    backgroundColor: theme.colors.background,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    gap: 4,
    padding: 12,
  },
});
