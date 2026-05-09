import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { listAdminConcertEvents } from '@/entities/concert-event/api/concert-event-api';
import type { ConcertEventStatus, ConcertEventVisibility } from '@/entities/concert-event/model/concert-event';
import { authenticatedRequestWithRefresh } from '@/features/auth/api/auth-api';
import { useAuth } from '@/features/auth/providers/auth-provider';
import { ConcertEventCard } from '@/features/concert-calendar/components/concert-event-card';
import { ScreenHeader } from '@/shared/ui/screen-header';
import { theme } from '@/shared/config/theme';
import {
  getConcertEventSourceTypeLabel,
  getConcertEventStatusLabel,
  getConcertEventVisibilityLabel,
} from '@/shared/lib/display-labels';

const statusOptions: ConcertEventStatus[] = ['SCHEDULED', 'POSTPONED', 'CANCELLED', 'ENDED'];
const visibilityOptions: ConcertEventVisibility[] = ['DRAFT', 'PUBLISHED', 'HIDDEN'];

interface AdminConcertEventFilters {
  artistName: string;
  eventName: string;
  status: ConcertEventStatus | '';
  venueName: string;
  visibility: ConcertEventVisibility | '';
}

export default function AdminConcertEventsScreen() {
  const { clearSession, session, setSession } = useAuth();
  const [filters, setFilters] = useState<AdminConcertEventFilters>({
    artistName: '',
    eventName: '',
    venueName: '',
    status: '',
    visibility: '',
  });
  const [refreshIndex, setRefreshIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [events, setEvents] = useState<Awaited<ReturnType<typeof listAdminConcertEvents>>['content']>([]);
  const [totalElements, setTotalElements] = useState(0);

  useFocusEffect(
    useCallback(() => {
      setRefreshIndex((value) => value + 1);
      return undefined;
    }, []),
  );

  useEffect(() => {
    let active = true;

    async function load() {
      if (!session) {
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const result = await authenticatedRequestWithRefresh(
          session,
          setSession,
          (accessToken) => listAdminConcertEvents({
            accessToken,
            artistName: filters.artistName || undefined,
            eventName: filters.eventName || undefined,
            size: 20,
            status: filters.status || undefined,
            venueName: filters.venueName || undefined,
            visibility: filters.visibility || undefined,
          }),
          clearSession,
        );

        if (!active) {
          return;
        }

        setEvents(result.content);
        setTotalElements(result.totalElements);
      } catch (loadError) {
        if (!active) {
          return;
        }

        setError(loadError instanceof Error ? loadError.message : '콘서트 목록을 불러오지 못했습니다.');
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
  }, [clearSession, filters, refreshIndex, session, setSession]);

  const activeFilterCount = useMemo(() => {
    return Object.values(filters).filter(Boolean).length;
  }, [filters]);

  return (
    <ScrollView contentContainerStyle={styles.content} style={styles.scrollView}>
      <ScreenHeader title="콘서트 관리" />

      <View style={styles.hero}>
        <View style={styles.heroBody}>
          <Text style={styles.heroTitle}>공연 게시물을 관리합니다</Text>
          <Text style={styles.heroText}>캘린더와 분리된 콘서트 데이터만 등록·수정·숨김 처리합니다.</Text>
        </View>
        <Pressable onPress={() => router.push('/admin/concert-events/new')} style={styles.primaryButton}>
          <Ionicons color={theme.colors.white} name="add" size={16} />
          <Text style={styles.primaryButtonText}>신규 등록</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>검색 / 필터</Text>
        <View style={styles.field}>
          <Text style={styles.label}>공연명</Text>
          <TextInput
            onChangeText={(text) => setFilters((current) => ({ ...current, eventName: text }))}
            placeholder="공연명 검색"
            placeholderTextColor={theme.colors.adminTextSubtle}
            style={styles.input}
            value={filters.eventName}
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>아티스트명</Text>
          <TextInput
            onChangeText={(text) => setFilters((current) => ({ ...current, artistName: text }))}
            placeholder="아티스트 검색"
            placeholderTextColor={theme.colors.adminTextSubtle}
            style={styles.input}
            value={filters.artistName}
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>공연장</Text>
          <TextInput
            onChangeText={(text) => setFilters((current) => ({ ...current, venueName: text }))}
            placeholder="공연장 검색"
            placeholderTextColor={theme.colors.adminTextSubtle}
            style={styles.input}
            value={filters.venueName}
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>상태</Text>
          <View style={styles.chipRow}>
            {statusOptions.map((status) => (
              <Pressable
                key={status}
                onPress={() => setFilters((current) => ({ ...current, status: current.status === status ? '' : status }))}
                style={[styles.chip, filters.status === status && styles.chipActive]}
              >
                <Text style={[styles.chipText, filters.status === status && styles.chipTextActive]}>
                  {getConcertEventStatusLabel(status)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>공개</Text>
          <View style={styles.chipRow}>
            {visibilityOptions.map((visibility) => (
              <Pressable
                key={visibility}
                onPress={() => setFilters((current) => ({ ...current, visibility: current.visibility === visibility ? '' : visibility }))}
                style={[styles.chip, filters.visibility === visibility && styles.chipActive]}
              >
                <Text style={[styles.chipText, filters.visibility === visibility && styles.chipTextActive]}>
                  {getConcertEventVisibilityLabel(visibility)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={styles.actionRow}>
          <Pressable onPress={() => setRefreshIndex((value) => value + 1)} style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>검색</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setFilters({
                artistName: '',
                eventName: '',
                venueName: '',
                status: '',
                visibility: '',
              });
              setRefreshIndex((value) => value + 1);
            }}
            style={styles.ghostButton}
          >
            <Text style={styles.ghostButtonText}>초기화</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>목록</Text>
        <Text style={styles.sectionBadge}>{activeFilterCount}개 필터 / {totalElements}건</Text>
      </View>

      {loading ? (
        <View style={styles.stateCard}>
          <Text style={styles.stateTitle}>목록을 불러오는 중입니다.</Text>
          <Text style={styles.stateText}>관리자 콘서트 데이터를 가져오고 있습니다.</Text>
        </View>
      ) : error ? (
        <View style={styles.stateCard}>
          <Text style={styles.stateTitle}>목록을 불러오지 못했습니다.</Text>
          <Text style={styles.stateText}>{error}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => setRefreshIndex((value) => value + 1)}
            style={styles.stateRetryButton}
          >
            <Text style={styles.stateRetryText}>다시 시도</Text>
          </Pressable>
        </View>
      ) : events.length === 0 ? (
        <View style={styles.stateCard}>
          <Text style={styles.stateTitle}>등록된 콘서트가 없습니다.</Text>
          <Text style={styles.stateText}>신규 등록 화면에서 첫 공연을 추가하세요.</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {events.map((event) => (
            <ConcertEventCard
              key={event.id}
              event={event}
              onPress={() => router.push(`/admin/concert-events/${event.id}`)}
              subtitle={`${getConcertEventVisibilityLabel(event.visibility)} · ${getConcertEventSourceTypeLabel(event.sourceType)}`}
            />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  card: {
    backgroundColor: theme.colors.card,
    borderRadius: 22,
    gap: 12,
    padding: 16,
  },
  cardTitle: {
    color: theme.colors.adminHero,
    fontSize: 15,
    fontWeight: '800',
  },
  chip: {
    backgroundColor: theme.colors.adminSurface,
    borderColor: theme.colors.adminBorder,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chipText: {
    color: theme.colors.adminTextMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  chipTextActive: {
    color: theme.colors.white,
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
  field: {
    gap: 8,
  },
  ghostButton: {
    alignItems: 'center',
    backgroundColor: theme.colors.adminMutedSurface,
    borderRadius: 16,
    flex: 1,
    paddingVertical: 12,
  },
  ghostButtonText: {
    color: theme.colors.adminTextMuted,
    fontSize: 13,
    fontWeight: '800',
  },
  hero: {
    backgroundColor: theme.colors.adminHero,
    borderRadius: 24,
    gap: 14,
    padding: 16,
  },
  heroBody: {
    gap: 4,
  },
  heroText: {
    color: theme.colors.adminTextInverseSoft,
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 18,
  },
  heroTitle: {
    color: theme.colors.white,
    fontSize: 18,
    fontWeight: '900',
  },
  input: {
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.adminBorder,
    borderRadius: 14,
    borderWidth: 1,
    color: theme.colors.adminHero,
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  label: {
    color: theme.colors.adminTextMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  list: {
    gap: 10,
  },
  primaryButton: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: theme.colors.primary,
    borderRadius: 16,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  primaryButtonText: {
    color: theme.colors.white,
    fontSize: 13,
    fontWeight: '800',
  },
  secondaryButton: {
    alignItems: 'center',
    backgroundColor: theme.colors.calendarAccent,
    borderRadius: 16,
    flex: 1,
    paddingVertical: 12,
  },
  secondaryButtonText: {
    color: theme.colors.white,
    fontSize: 13,
    fontWeight: '800',
  },
  scrollView: {
    backgroundColor: theme.colors.background,
  },
  sectionBadge: {
    backgroundColor: theme.colors.calendarAccentContainer,
    borderRadius: 999,
    color: theme.colors.calendarAccentText,
    fontSize: 12,
    fontWeight: '800',
    overflow: 'hidden',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  sectionHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: theme.colors.adminHero,
    fontSize: 18,
    fontWeight: '800',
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
  stateRetryButton: {
    backgroundColor: theme.colors.primary,
    marginTop: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  stateRetryText: {
    color: theme.colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  stateTitle: {
    color: theme.colors.adminText,
    fontSize: 15,
    fontWeight: '800',
  },
});
