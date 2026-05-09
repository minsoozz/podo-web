import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { getAdminConcertEvent, updateAdminConcertEvent } from '@/entities/concert-event/api/concert-event-api';
import type { ConcertEventResponse } from '@/entities/concert-event/model/concert-event';
import { authenticatedRequestWithRefresh } from '@/features/auth/api/auth-api';
import { useAuth } from '@/features/auth/providers/auth-provider';
import { ConcertEventEditor, type ConcertEventEditorValues } from '@/features/concert-calendar/components/concert-event-editor';
import {
  formatKoreanDateTime,
  getConcertEventSourceTypeLabel,
  getConcertEventVisibilityLabel,
} from '@/shared/lib/display-labels';
import { ScreenHeader } from '@/shared/ui/screen-header';
import { theme } from '@/shared/config/theme';
import { appRoutes } from '@/shared/config/routes';
import { navigateBackOrReplace } from '@/shared/lib/navigation';

function toEditorValues(event: ConcertEventResponse): ConcertEventEditorValues {
  return {
    artistName: event.artistName,
    bookingUrl: event.bookingUrl ?? '',
    description: event.description ?? '',
    eventDateTime: event.eventDateTime,
    eventName: event.eventName,
    posterImageUrl: event.posterImageUrl ?? '',
    reservationOpenAt: event.reservationOpenAt ?? '',
    sourceLink: event.sourceLink ?? '',
    status: event.status,
    timezone: event.timezone,
    venueName: event.venueName,
    visibility: event.visibility,
  };
}

export default function ConcertEventDetailScreen() {
  const { clearSession, session, setSession } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const numericId = Number(id);
  const [event, setEvent] = useState<ConcertEventResponse | null>(null);
  const [values, setValues] = useState<ConcertEventEditorValues | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      if (!session) {
        setError('관리자 인증 정보가 없습니다.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const result = await authenticatedRequestWithRefresh(
          session,
          setSession,
          (accessToken) => getAdminConcertEvent(accessToken, numericId),
          clearSession,
        );
        if (!active) {
          return;
        }

        setEvent(result);
        setValues(toEditorValues(result));
      } catch (loadError) {
        if (!active) {
          return;
        }

        setError(loadError instanceof Error ? loadError.message : '공연 상세를 불러오지 못했습니다.');
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    if (!Number.isNaN(numericId)) {
      void load();
    } else {
      setError('잘못된 공연 ID입니다.');
      setLoading(false);
    }

    return () => {
      active = false;
    };
  }, [clearSession, numericId, session, setSession]);

  const metaText = useMemo(() => {
    if (!event) {
      return '';
    }

    return `${getConcertEventVisibilityLabel(event.visibility)} · ${getConcertEventSourceTypeLabel(event.sourceType)} · 생성 ${formatKoreanDateTime(event.createdAt)} · 수정 ${formatKoreanDateTime(event.updatedAt)}`;
  }, [event]);

  const submit = async () => {
    if (!values || !session) {
      return;
    }

    setSaving(true);
    setError(null);
    setSavedMessage(null);

    try {
      const updated = await authenticatedRequestWithRefresh(
        session,
        setSession,
        (accessToken) => updateAdminConcertEvent(accessToken, numericId, {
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
        }),
        clearSession,
      );
      setEvent(updated);
      setValues(toEditorValues(updated));
      setSavedMessage('저장되었습니다.');
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : '저장에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content} style={styles.scrollView}>
      <ScreenHeader title="콘서트 상세" />

      <View style={styles.topCard}>
        <Text style={styles.topTitle}>{event?.eventName ?? '불러오는 중'}</Text>
        <Text style={styles.topText}>{event ? `${event.artistName} · ${event.venueName}` : '공연 정보를 확인하고 수정합니다.'}</Text>
        {metaText ? <Text style={styles.topMeta}>{metaText}</Text> : null}
      </View>

      {loading ? (
        <View style={styles.stateCard}>
          <Text style={styles.stateTitle}>불러오는 중입니다.</Text>
          <Text style={styles.stateText}>선택한 콘서트 정보를 가져오고 있습니다.</Text>
        </View>
      ) : error ? (
        <View style={styles.stateCard}>
          <Text style={styles.stateTitle}>상세를 불러오지 못했습니다.</Text>
          <Text style={styles.stateText}>{error}</Text>
          <Pressable onPress={() => navigateBackOrReplace(appRoutes.adminConcertEvents)} style={styles.backButton}>
            <Text style={styles.backButtonText}>뒤로 가기</Text>
          </Pressable>
        </View>
      ) : values ? (
        <>
          {savedMessage ? (
            <View style={styles.savedCard}>
              <Text style={styles.savedText}>{savedMessage}</Text>
            </View>
          ) : null}
          <View style={styles.formCard}>
            <ConcertEventEditor
              disabled={saving}
              onChange={setValues}
              onSubmit={submit}
              submitLabel={saving ? '저장 중...' : '변경 저장'}
              values={values}
            />
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  backButton: {
    alignSelf: 'flex-start',
    backgroundColor: theme.colors.calendarAccent,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  backButtonText: {
    color: theme.colors.white,
    fontSize: 13,
    fontWeight: '800',
  },
  content: {
    alignSelf: 'center',
    gap: 14,
    maxWidth: 430,
    paddingBottom: 40,
    paddingHorizontal: 16,
    paddingTop: 8,
    width: '100%',
  },
  formCard: {
    backgroundColor: theme.colors.card,
    borderRadius: 22,
    padding: 16,
  },
  savedCard: {
    backgroundColor: theme.colors.calendarAccentSurface,
    borderColor: theme.colors.calendarAccentBorder,
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
  },
  savedText: {
    color: theme.colors.calendarAccentText,
    fontSize: 12,
    fontWeight: '700',
  },
  scrollView: {
    backgroundColor: theme.colors.background,
  },
  stateCard: {
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: 20,
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  stateText: {
    color: theme.colors.adminTextSoft,
    fontSize: 13,
    textAlign: 'center',
  },
  stateTitle: {
    color: theme.colors.adminText,
    fontSize: 15,
    fontWeight: '800',
  },
  topCard: {
    backgroundColor: theme.colors.adminHero,
    borderRadius: 24,
    gap: 4,
    padding: 16,
  },
  topMeta: {
    color: theme.colors.adminTextSubtle,
    fontSize: 11,
    fontWeight: '600',
  },
  topText: {
    color: theme.colors.adminTextInverseSoft,
    fontSize: 12,
  },
  topTitle: {
    color: theme.colors.white,
    fontSize: 18,
    fontWeight: '900',
  },
});
