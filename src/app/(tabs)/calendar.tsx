import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Calendar, LocaleConfig, type DateData } from 'react-native-calendars';

import {
  formatConcertDayLabel,
} from '@/entities/concert-event/model/concert-event';
import { getConcertCalendarMonth } from '@/entities/concert-event/api/concert-event-api';
import { ConcertEventCard } from '@/features/concert-calendar/components/concert-event-card';
import { getDisplayErrorMessage } from '@/shared/api/client';
import { theme } from '@/shared/config/theme';
import { Button } from '@/shared/ui/button';
import { LoadingState } from '@/shared/ui/loading-state';
import { StatusStateCard } from '@/shared/ui/status-state-card';
import { TabPage } from '@/shared/ui/tab-page';

const dotColors: Record<string, string> = {
  CANCELLED: theme.colors.danger,
  ENDED: theme.colors.adminTextSoft,
  POSTPONED: theme.colors.warning,
  PUBLISHED: theme.colors.success,
  DRAFT: theme.colors.adminTextSubtle,
  SCHEDULED: theme.colors.info,
  HIDDEN: theme.colors.hidden,
};

LocaleConfig.locales.ko = {
  dayNames: ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'],
  dayNamesShort: ['일', '월', '화', '수', '목', '금', '토'],
  monthNames: [
    '1월',
    '2월',
    '3월',
    '4월',
    '5월',
    '6월',
    '7월',
    '8월',
    '9월',
    '10월',
    '11월',
    '12월',
  ],
  monthNamesShort: ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'],
  today: '오늘',
};
LocaleConfig.defaultLocale = 'ko';

function todayKey() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function CalendarScreen() {
  const [selectedDate, setSelectedDate] = useState(todayKey());
  const [visibleYear, setVisibleYear] = useState(Number(selectedDate.slice(0, 4)));
  const [visibleMonth, setVisibleMonth] = useState(Number(selectedDate.slice(5, 7)));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [calendar, setCalendar] = useState<Awaited<ReturnType<typeof getConcertCalendarMonth>> | null>(null);
  const [retryIndex, setRetryIndex] = useState(0);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const result = await getConcertCalendarMonth(visibleYear, visibleMonth);
        if (!active) {
          return;
        }

        setCalendar(result);
        setSelectedDate((current) => {
          const dates = new Set(result.days.map((day) => day.date));
          if (dates.has(current)) {
            return current;
          }
          return result.days[0]?.date ?? `${visibleYear}-${String(visibleMonth).padStart(2, '0')}-01`;
        });
      } catch (loadError) {
        if (!active) {
          return;
        }

        setError(getDisplayErrorMessage(loadError, '콘서트 정보를 불러오지 못했습니다.'));
        setCalendar(null);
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
  }, [retryIndex, visibleMonth, visibleYear]);

  const dayMap = useMemo(() => {
    return new Map(calendar?.days.map((day) => [day.date, day]) ?? []);
  }, [calendar]);

  const markedDates = useMemo(() => {
    const marks: Record<string, { dots: { color: string }[]; selected?: boolean; selectedColor?: string }> = {};

    calendar?.days.forEach((day) => {
      const dots = day.events.slice(0, 3).map((event) => ({
        color: dotColors[event.status] ?? dotColors.SCHEDULED,
      }));

      marks[day.date] = {
        dots,
      };
    });

    marks[selectedDate] = {
      ...(marks[selectedDate] ?? { dots: [] }),
      selected: true,
      selectedColor: theme.colors.calendarAccent,
    };

    return marks;
  }, [calendar?.days, selectedDate]);

  const selectedEvents = dayMap.get(selectedDate)?.events ?? [];

  return (
    <TabPage active="calendar" contentContainerStyle={styles.content}>
      <View style={styles.banner}>
        <View style={styles.bannerIcon}>
          <Ionicons color={theme.colors.primaryDim} name="musical-notes" size={16} />
        </View>
        <View style={styles.bannerBody}>
          <Text style={styles.bannerTitle}>공연 일정</Text>
          <Text numberOfLines={1} style={styles.bannerText}>월별 콘서트를 확인하고 교환 타이밍을 맞춰보세요.</Text>
        </View>
      </View>

      <View style={styles.calendarCard}>
        <Calendar
          current={`${visibleYear}-${String(visibleMonth).padStart(2, '0')}-01`}
          enableSwipeMonths
          firstDay={0}
          hideExtraDays={false}
          markedDates={markedDates}
          markingType="multi-dot"
          onDayPress={(day: DateData) => setSelectedDate(day.dateString)}
          onMonthChange={(month) => {
            setVisibleYear(month.year);
            setVisibleMonth(month.month);
          }}
          theme={{
            arrowColor: theme.colors.calendarAccent,
            backgroundColor: theme.colors.card,
            calendarBackground: theme.colors.card,
            dayTextColor: theme.colors.adminText,
            dotColor: theme.colors.calendarAccent,
            monthTextColor: theme.colors.adminText,
            selectedDayBackgroundColor: theme.colors.calendarAccent,
            selectedDayTextColor: theme.colors.onCalendarAccent,
            textDayFontWeight: '500',
            textMonthFontSize: 16,
            textMonthFontWeight: '700',
            todayTextColor: theme.colors.calendarAccent,
          }}
        />
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{formatConcertDayLabel(selectedDate)}</Text>
        <Text style={styles.sectionBadge}>{selectedEvents.length}개 공연</Text>
      </View>

      {loading ? (
        <LoadingState message="공연 정보를 불러오는 중입니다." style={styles.loadingText} />
      ) : error ? (
        <StatusStateCard
          bodyStyle={styles.stateText}
          description={error}
          footer={<Button onPress={() => setRetryIndex((value) => value + 1)} text="다시 시도" />}
          title="공연 정보를 불러오지 못했습니다."
          titleStyle={styles.stateTitle}
          tone="error"
        />
      ) : selectedEvents.length === 0 ? (
        <StatusStateCard
          bodyStyle={styles.stateText}
          description="선택한 날짜에는 게시된 콘서트 정보가 없습니다."
          title="등록된 공연이 없습니다."
          titleStyle={styles.stateTitle}
        />
      ) : (
        <View style={styles.eventList}>
          {selectedEvents.map((event) => (
            <ConcertEventCard
              key={event.id}
              event={event}
              onPress={() => router.push(`/concert-events/${event.id}`)}
            />
          ))}
        </View>
      )}
    </TabPage>
  );
}

const styles = StyleSheet.create({
  banner: {
    alignItems: 'center',
    backgroundColor: theme.colors.primaryContainer,
    borderColor: theme.colors.shellBorder,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    minHeight: 58,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bannerBody: {
    flex: 1,
    gap: 1,
  },
  bannerIcon: {
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: 12,
    height: 30,
    justifyContent: 'center',
    width: 30,
  },
  bannerText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 16,
  },
  bannerTitle: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 18,
  },
  calendarCard: {
    backgroundColor: theme.colors.card,
    borderRadius: 22,
    overflow: 'hidden',
    padding: 8,
  },
  content: {
    gap: 14,
    paddingBottom: 120,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  eventList: {
    gap: 10,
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
  loadingText: {
    color: theme.colors.adminTextSoft,
    fontSize: 13,
  },
  stateText: {
    color: theme.colors.adminTextSoft,
    fontSize: 13,
    lineHeight: 19,
  },
  stateTitle: {
    color: theme.colors.adminText,
    fontSize: 15,
    fontWeight: '800',
  },
});
