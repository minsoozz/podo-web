import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { createAdminConcertEvent } from '@/entities/concert-event/api/concert-event-api';
import type { AdminCreateConcertEventRequest } from '@/entities/concert-event/model/concert-event';
import { authenticatedRequestWithRefresh } from '@/features/auth/api/auth-api';
import { useAuth } from '@/features/auth/providers/auth-provider';
import { ConcertEventEditor, type ConcertEventEditorValues } from '@/features/concert-calendar/components/concert-event-editor';
import { ScreenHeader } from '@/shared/ui/screen-header';
import { theme } from '@/shared/config/theme';

const initialValues: ConcertEventEditorValues = {
  artistName: '',
  bookingUrl: '',
  description: '',
  eventDateTime: '',
  eventName: '',
  posterImageUrl: '',
  reservationOpenAt: '',
  sourceLink: '',
  status: 'SCHEDULED',
  timezone: 'Asia/Seoul',
  venueName: '',
  visibility: 'DRAFT',
};

function toRequest(values: ConcertEventEditorValues): AdminCreateConcertEventRequest {
  return {
    artistName: values.artistName.trim(),
    bookingUrl: values.bookingUrl?.trim() || undefined,
    description: values.description?.trim() || undefined,
    eventDateTime: values.eventDateTime.trim(),
    eventName: values.eventName.trim(),
    posterImageUrl: values.posterImageUrl?.trim() || undefined,
    reservationOpenAt: values.reservationOpenAt?.trim() || undefined,
    sourceLink: values.sourceLink?.trim() || undefined,
    status: values.status,
    timezone: values.timezone.trim(),
    venueName: values.venueName.trim(),
    visibility: values.visibility,
  };
}

export default function NewConcertEventScreen() {
  const { clearSession, session, setSession } = useAuth();
  const [values, setValues] = useState(initialValues);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (!session) {
      setError('로그인이 필요합니다.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const created = await authenticatedRequestWithRefresh(
        session,
        setSession,
        (accessToken) => createAdminConcertEvent(accessToken, toRequest(values)),
        clearSession,
      );
      router.replace(`/admin/concert-events/${created.id}`);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : '등록에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content} style={styles.scrollView}>
      <ScreenHeader title="콘서트 등록" />

      <View style={styles.helperCard}>
        <Text style={styles.helperTitle}>관리자 전용 등록 화면</Text>
        <Text style={styles.helperText}>콘서트 게시판에 노출할 공연 정보를 입력합니다.</Text>
      </View>

      {error ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>저장 실패</Text>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <View style={styles.formCard}>
        <ConcertEventEditor
          disabled={submitting}
          onChange={setValues}
          onSubmit={submit}
          submitLabel={submitting ? '등록 중...' : '콘서트 등록'}
          values={values}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    alignSelf: 'center',
    gap: 14,
    maxWidth: 430,
    paddingBottom: 40,
    paddingHorizontal: 16,
    paddingTop: 8,
    width: '100%',
  },
  errorCard: {
    backgroundColor: theme.colors.dangerSurface,
    borderColor: theme.colors.dangerBorder,
    borderRadius: 18,
    borderWidth: 1,
    gap: 4,
    padding: 14,
  },
  errorText: {
    color: theme.colors.dangerText,
    fontSize: 12,
  },
  errorTitle: {
    color: theme.colors.dangerTextStrong,
    fontSize: 13,
    fontWeight: '800',
  },
  formCard: {
    backgroundColor: theme.colors.card,
    borderRadius: 22,
    padding: 16,
  },
  helperCard: {
    backgroundColor: theme.colors.calendarAccentSurface,
    borderColor: theme.colors.calendarAccentBorder,
    borderRadius: 20,
    borderWidth: 1,
    gap: 4,
    padding: 14,
  },
  helperText: {
    color: theme.colors.calendarAccentText,
    fontSize: 12,
  },
  helperTitle: {
    color: theme.colors.onCalendarAccentContainer,
    fontSize: 14,
    fontWeight: '800',
  },
  scrollView: {
    backgroundColor: theme.colors.background,
  },
});
