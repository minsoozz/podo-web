import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { getConcertEvent } from '@/entities/concert-event/api/concert-event-api';
import type { ConcertEventResponse } from '@/entities/concert-event/model/concert-event';
import { ConcertEventCard } from '@/features/concert-calendar/components/concert-event-card';
import {
  getConcertEventSourceTypeLabel,
  getConcertEventVisibilityLabel,
} from '@/shared/lib/display-labels';
import { getDisplayErrorMessage } from '@/shared/api/client';
import { appRoutes } from '@/shared/config/routes';
import { theme } from '@/shared/config/theme';
import { navigateBackOrReplace } from '@/shared/lib/navigation';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { Screen } from '@/shared/ui/screen';
import { ScreenHeader } from '@/shared/ui/screen-header';

export default function ConcertEventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const numericId = Number(id);
  const [event, setEvent] = useState<ConcertEventResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const result = await getConcertEvent(numericId);
        if (active) {
          setEvent(result);
        }
      } catch (loadError) {
        if (active) {
          setEvent(null);
          setError(getDisplayErrorMessage(loadError, '콘서트 상세를 불러오지 못했습니다.', {
            notFound: '공연 정보를 찾을 수 없습니다.',
          }));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    if (!Number.isNaN(numericId)) {
      void load();
    } else {
      setEvent(null);
      setError('잘못된 공연 ID입니다.');
      setLoading(false);
    }

    return () => {
      active = false;
    };
  }, [numericId]);

  if (loading) {
    return (
      <Screen active="calendar">
        <ScreenHeader onPressBack={() => navigateBackOrReplace(appRoutes.calendar)} title="콘서트 상세" />
        <Card>
          <Text style={styles.stateTitle}>콘서트 정보를 불러오는 중입니다.</Text>
          <Text style={styles.stateText}>선택한 공연의 상세 정보를 준비하고 있습니다.</Text>
        </Card>
      </Screen>
    );
  }

  if (!event) {
    return (
      <Screen active="calendar">
        <ScreenHeader onPressBack={() => navigateBackOrReplace(appRoutes.calendar)} title="콘서트 상세" />
        <Card style={styles.stateCard} tone="soft">
          <Text style={styles.stateTitle}>상세를 불러오지 못했습니다.</Text>
          <Text style={styles.stateText}>{error ?? '공연 정보를 확인할 수 없습니다.'}</Text>
          <Button onPress={() => navigateBackOrReplace(appRoutes.calendar)} text="이전 화면으로" variant="secondary" />
        </Card>
      </Screen>
    );
  }

  const bookingUrl = event.bookingUrl;
  const sourceLink = event.sourceLink;

  return (
    <Screen active="calendar">
      <ScreenHeader
        onPressBack={() => navigateBackOrReplace(appRoutes.calendar)}
        subtitle={`${getConcertEventVisibilityLabel(event.visibility)} · ${getConcertEventSourceTypeLabel(event.sourceType)}`}
        title="콘서트 상세"
      />
      <ConcertEventCard
        event={event}
        subtitle={event.venueName}
      />
      {event.description ? (
        <Card>
          <Text style={styles.sectionTitle}>공연 소개</Text>
          <Text style={styles.bodyText}>{event.description}</Text>
        </Card>
      ) : null}
      <Card>
        <Text style={styles.sectionTitle}>안내 링크</Text>
        <View style={styles.linkGroup}>
          {bookingUrl ? (
            <Button onPress={() => void Linking.openURL(bookingUrl)} text="예매 페이지 열기" />
          ) : null}
          {sourceLink ? (
            <Button onPress={() => void Linking.openURL(sourceLink)} text="원본 안내 보기" variant="secondary" />
          ) : null}
          {!bookingUrl && !sourceLink ? (
            <Text style={styles.stateText}>현재 연결된 안내 링크가 없습니다.</Text>
          ) : null}
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  bodyText: {
    color: theme.colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
  },
  linkGroup: {
    gap: 10,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  stateCard: {
    gap: 10,
  },
  stateText: {
    color: theme.colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  stateTitle: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
});
