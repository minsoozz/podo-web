import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Calendar, LocaleConfig, type DateData } from 'react-native-calendars';

import {
  buildExchangeRequestListQuery,
  fetchExchangeRequestList,
  fetchExchangeRequestListWithSession,
} from '@/entities/exchange-request/api/exchange-request-api';
import {
  DEFAULT_EXCHANGE_REQUEST_PAGE,
  DEFAULT_EXCHANGE_REQUEST_PAGE_SIZE,
  DEFAULT_EXCHANGE_REQUEST_SORT,
  type ExchangeRequestSortOption,
  type ExchangeRequestSummary,
  type ExchangeStatus,
} from '@/entities/exchange-request/model/exchange-request';
import { createExchangeWishlist, deleteExchangeWishlist } from '@/entities/exchange-wishlist/api/exchange-wishlist-api';
import type { AuthSession } from '@/entities/auth/model/auth';
import { authenticatedRequestWithRefresh } from '@/features/auth/api/auth-api';
import { useAuth } from '@/features/auth/providers/auth-provider';
import { ExchangeRequestListCard } from '@/features/exchange-request/components/exchange-request-list-card';
import { getDisplayErrorMessage } from '@/shared/api/client';
import { appRoutes, withReturnTo } from '@/shared/config/routes';
import { theme } from '@/shared/config/theme';
import { Button } from '@/shared/ui/button';
import { LoadingState } from '@/shared/ui/loading-state';
import { StatusStateCard } from '@/shared/ui/status-state-card';
import { TabPage } from '@/shared/ui/tab-page';

const SORT_OPTIONS: {
  description: string;
  label: string;
  value: ExchangeRequestSortOption;
}[] = [
  {
    description: '최근 등록된 교환글부터 보여줍니다.',
    label: '최신순',
    value: 'latest',
  },
  {
    description: '공연일이 가까운 교환글부터 보여줍니다.',
    label: '공연 임박순',
    value: 'eventDateSoon',
  },
  {
    description: '위시리스트에 많이 저장된 교환글부터 보여줍니다.',
    label: '관심순',
    value: 'interest',
  },
];

const STATUS_OPTIONS: { description: string; label: string; value: ExchangeStatus }[] = [
  {
    description: '지금 채팅을 열 수 있는 교환글만 봅니다.',
    label: '모집 중',
    value: 'OPEN',
  },
  {
    description: '이미 매칭된 교환글을 확인합니다.',
    label: '매칭 완료',
    value: 'MATCHED',
  },
  {
    description: '취소된 교환글을 확인합니다.',
    label: '취소됨',
    value: 'CANCELLED',
  },
  {
    description: '만료된 교환글을 확인합니다.',
    label: '만료됨',
    value: 'EXPIRED',
  },
];

type ActionNotice = {
  message: string;
  showWishlistLink: boolean;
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

const listPageCache = new Map<string, Record<number, ExchangeRequestSummary[]>>();

function getSingleParam(value?: string | string[]) {
  return Array.isArray(value) ? value[0] ?? '' : value ?? '';
}

function parsePageParam(value?: string | string[]) {
  const parsed = Number.parseInt(getSingleParam(value), 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_EXCHANGE_REQUEST_PAGE;
}

function parseSizeParam(value?: string | string[]) {
  const parsed = Number.parseInt(getSingleParam(value), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_EXCHANGE_REQUEST_PAGE_SIZE;
}

function parseSortParam(value?: string | string[]): ExchangeRequestSortOption {
  const sort = getSingleParam(value);
  return SORT_OPTIONS.some((option) => option.value === sort)
    ? (sort as ExchangeRequestSortOption)
    : DEFAULT_EXCHANGE_REQUEST_SORT;
}

function parseStatusParam(value?: string | string[]): ExchangeStatus {
  const status = getSingleParam(value);
  return STATUS_OPTIONS.some((option) => option.value === status) ? (status as ExchangeStatus) : 'OPEN';
}

function parseEventDateParam(value?: string | string[]) {
  const eventDate = getSingleParam(value).trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(eventDate) ? eventDate : '';
}

function isValidDateParts(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function toIsoDate(year: string, month: string, day: string) {
  const parsedYear = Number.parseInt(year, 10);
  const parsedMonth = Number.parseInt(month, 10);
  const parsedDay = Number.parseInt(day, 10);

  if (!isValidDateParts(parsedYear, parsedMonth, parsedDay)) {
    return '';
  }

  return `${parsedYear}-${String(parsedMonth).padStart(2, '0')}-${String(parsedDay).padStart(2, '0')}`;
}

function normalizeDateInput(value: string) {
  const trimmed = value.trim();

  if (!trimmed) {
    return '';
  }

  const separated = /^(\d{4})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{1,2})$/.exec(trimmed);
  if (separated) {
    return toIsoDate(separated[1], separated[2], separated[3]) || trimmed;
  }

  const korean = /^(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일?$/.exec(trimmed);
  if (korean) {
    return toIsoDate(korean[1], korean[2], korean[3]) || trimmed;
  }

  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : trimmed;
}

function normalizeValidDateInput(value: string) {
  const normalized = normalizeDateInput(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(normalized) ? normalized : '';
}

function formatDateForInput(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return value;
  }

  return `${match[1]}. ${Number.parseInt(match[2], 10)}. ${Number.parseInt(match[3], 10)}`;
}

function addDays(value: string, amount: number) {
  const [year, month, day] = value.split('-').map((part) => Number.parseInt(part, 10));
  const date = new Date(Date.UTC(year, month - 1, day + amount));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

function buildMarkedRange(startDate: string, endDate: string) {
  const start = startDate || endDate;
  const end = endDate || startDate;

  if (!start || !end) {
    return {};
  }

  const from = start <= end ? start : end;
  const to = start <= end ? end : start;
  const markedDates: Record<string, {
    color: string;
    endingDay?: boolean;
    startingDay?: boolean;
    textColor: string;
  }> = {};
  let current = from;

  while (current <= to) {
    markedDates[current] = {
      color: current === from || current === to ? theme.colors.primary : theme.colors.primaryContainer,
      endingDay: current === to,
      startingDay: current === from,
      textColor: current === from || current === to ? theme.colors.white : theme.colors.primaryDim,
    };
    current = addDays(current, 1);
  }

  return markedDates;
}

function hasNextPage(page: number, size: number, totalElements: number, nextFromApi?: boolean) {
  if (typeof nextFromApi === 'boolean') {
    return nextFromApi;
  }

  return (page + 1) * size < totalElements;
}

export default function ExploreScreen() {
  const params = useLocalSearchParams<{
    eventDate?: string | string[];
    eventEndDate?: string | string[];
    eventStartDate?: string | string[];
    page?: string | string[];
    q?: string | string[];
    size?: string | string[];
    sort?: string | string[];
    status?: string | string[];
  }>();
  const { clearSession, isHydrated, isLoggedIn, session, setSession } = useAuth();
  const [requestPages, setRequestPages] = useState<Record<number, ExchangeRequestSummary[]>>({});
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryIndex, setRetryIndex] = useState(0);
  const [savingRequestId, setSavingRequestId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<ActionNotice | null>(null);
  const [currentPage, setCurrentPage] = useState(DEFAULT_EXCHANGE_REQUEST_PAGE);
  const [hasNext, setHasNext] = useState(false);
  const hasFocusedOnceRef = useRef(false);
  const savingRequestIdsRef = useRef<Set<number>>(new Set());
  const queryParam = getSingleParam(params.q);
  const pageParam = parsePageParam(params.page);
  const sizeParam = parseSizeParam(params.size);
  const sortParam = parseSortParam(params.sort);
  const legacyEventDateParam = parseEventDateParam(params.eventDate);
  const eventStartDateParam = parseEventDateParam(params.eventStartDate) || legacyEventDateParam;
  const eventEndDateParam = parseEventDateParam(params.eventEndDate) || legacyEventDateParam;
  const statusParam = parseStatusParam(params.status);
  const committedKeyword = queryParam.trim();
  const [searchText, setSearchText] = useState(queryParam);
  const [eventStartDateText, setEventStartDateText] = useState(eventStartDateParam);
  const [eventEndDateText, setEventEndDateText] = useState(eventEndDateParam);
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const appliedListKey = `${committedKeyword}::${eventStartDateParam}::${eventEndDateParam}::${statusParam ?? ''}::${sizeParam}::${sortParam}`;
  const requests = useMemo(
    () =>
      Object.keys(requestPages)
        .map((key) => Number.parseInt(key, 10))
        .sort((left, right) => left - right)
        .flatMap((page) => requestPages[page] ?? []),
    [requestPages],
  );

  useFocusEffect(
    useCallback(() => {
      if (hasFocusedOnceRef.current) {
        setRetryIndex((current) => current + 1);
      } else {
        hasFocusedOnceRef.current = true;
      }

      return undefined;
    }, []),
  );

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(pageParam === DEFAULT_EXCHANGE_REQUEST_PAGE);
      setLoadingMore(pageParam > DEFAULT_EXCHANGE_REQUEST_PAGE);
      setError(null);
      setActionError(null);
      setActionNotice(null);

      try {
        const listOptions = {
          eventEndDate: eventEndDateParam || undefined,
          eventStartDate: eventStartDateParam || undefined,
          keyword: committedKeyword || undefined,
          page: pageParam,
          size: sizeParam,
          sort: sortParam,
          status: statusParam,
        };
        const result = session
          ? await authenticatedRequestWithRefresh(
              session,
              setSession,
              (accessToken) => fetchExchangeRequestListWithSession(accessToken, listOptions),
              clearSession,
            )
          : await fetchExchangeRequestList(listOptions);

        if (active) {
          const cachedPages = listPageCache.get(appliedListKey) ?? {};
          const nextPages =
            pageParam === DEFAULT_EXCHANGE_REQUEST_PAGE
              ? { ...cachedPages, [result.page]: result.content }
              : Object.fromEntries(
                  Object.entries(cachedPages).filter(([page]) => Number.parseInt(page, 10) <= result.page),
                );

          nextPages[result.page] = result.content;
          listPageCache.set(appliedListKey, nextPages);

          const highestLoadedPage = Math.max(...Object.keys(nextPages).map((page) => Number.parseInt(page, 10)));
          setRequestPages(nextPages);
          setCurrentPage(highestLoadedPage);
          setHasNext(hasNextPage(highestLoadedPage, result.size, result.totalElements));
        }
      } catch (loadError) {
        if (active) {
          setError(getDisplayErrorMessage(loadError, '교환글을 불러오지 못했습니다.'));
          if (pageParam === DEFAULT_EXCHANGE_REQUEST_PAGE) {
            setRequestPages({});
          }
          setCurrentPage(DEFAULT_EXCHANGE_REQUEST_PAGE);
          setHasNext(false);
        }
      } finally {
        if (active) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [appliedListKey, clearSession, committedKeyword, eventEndDateParam, eventStartDateParam, pageParam, retryIndex, session, setSession, sizeParam, sortParam, statusParam]);

  useEffect(() => {
    setSearchText((current) => (current === queryParam ? current : queryParam));
  }, [queryParam]);

  useEffect(() => {
    setEventStartDateText((current) => (current === eventStartDateParam ? current : eventStartDateParam));
  }, [eventStartDateParam]);

  useEffect(() => {
    setEventEndDateText((current) => (current === eventEndDateParam ? current : eventEndDateParam));
  }, [eventEndDateParam]);

  const trimmedSearchText = searchText.trim();
  const normalizedDraftStartDate = normalizeValidDateInput(eventStartDateText);
  const normalizedDraftEndDate = normalizeValidDateInput(eventEndDateText);
  const hasInvalidStartDate = Boolean(eventStartDateText.trim() && !normalizedDraftStartDate);
  const hasInvalidEndDate = Boolean(eventEndDateText.trim() && !normalizedDraftEndDate);
  const hasSearchQuery = committedKeyword.length > 0;
  const hasCommittedFilters = Boolean(eventStartDateParam || eventEndDateParam);
  const hasDraftFilters = Boolean(normalizedDraftStartDate || normalizedDraftEndDate);
  const canSubmitSearch = Boolean(
    trimmedSearchText ||
      normalizedDraftStartDate ||
      normalizedDraftEndDate ||
      hasSearchQuery ||
      hasCommittedFilters,
  );
  const canApplySearch = canSubmitSearch && !hasInvalidStartDate && !hasInvalidEndDate;
  const markedDates = useMemo(
    () => buildMarkedRange(normalizedDraftStartDate, normalizedDraftEndDate),
    [normalizedDraftEndDate, normalizedDraftStartDate],
  );
  const focusedCalendarMonth = normalizedDraftStartDate || normalizedDraftEndDate || eventStartDateParam || eventEndDateParam;
  const dateInputError = hasInvalidStartDate || hasInvalidEndDate
    ? '날짜를 다시 확인해 주세요. 예: 2026. 5. 10'
    : null;

  const replaceListRoute = (options: {
    eventEndDate?: string;
    eventStartDate?: string;
    keyword?: string;
    page: number;
    size: number;
    sort: ExchangeRequestSortOption;
    status?: ExchangeStatus;
  }) => {
    router.replace(`${appRoutes.explore}?${buildExchangeRequestListQuery(options)}`);
  };

  const submitSearch = () => {
    if (hasInvalidStartDate || hasInvalidEndDate) {
      return;
    }

    if (
      trimmedSearchText === committedKeyword &&
      normalizedDraftStartDate === eventStartDateParam &&
      normalizedDraftEndDate === eventEndDateParam &&
      pageParam === DEFAULT_EXCHANGE_REQUEST_PAGE
    ) {
      setFiltersExpanded(false);
      setRetryIndex((current) => current + 1);
      return;
    }

    setFiltersExpanded(false);
    replaceListRoute({
      eventEndDate: normalizedDraftEndDate || undefined,
      eventStartDate: normalizedDraftStartDate || undefined,
      keyword: trimmedSearchText || undefined,
      page: DEFAULT_EXCHANGE_REQUEST_PAGE,
      size: sizeParam,
      sort: sortParam,
    });
  };

  const selectCalendarDate = (day: DateData) => {
    const selectedDate = day.dateString;
    const selectedDisplayDate = formatDateForInput(selectedDate);

    if (!normalizedDraftStartDate || (normalizedDraftStartDate && normalizedDraftEndDate)) {
      setEventStartDateText(selectedDisplayDate);
      setEventEndDateText('');
      return;
    }

    if (selectedDate < normalizedDraftStartDate) {
      setEventStartDateText(selectedDisplayDate);
      setEventEndDateText('');
      return;
    }

    setEventEndDateText(selectedDisplayDate);
  };

  const updateRequestWishlistState = (
    exchangeRequestId: number,
    updater: (current: ExchangeRequestSummary) => ExchangeRequestSummary,
  ) => {
    setRequestPages((current) =>
      Object.fromEntries(
        Object.entries(current).map(([page, items]) => [
          page,
          items.map((request) => (request.id === exchangeRequestId ? updater(request) : request)),
        ]),
      ),
    );
  };

  const createWishlist = async (currentRequest: ExchangeRequestSummary, currentSession: AuthSession) => {
    const createdItem = await authenticatedRequestWithRefresh(
      currentSession,
      setSession,
      (accessToken) => createExchangeWishlist(accessToken, currentRequest.id),
      clearSession,
    );

    updateRequestWishlistState(currentRequest.id, (request) => ({
      ...request,
      isWishlisted: true,
      wishlistCount: createdItem.exchangeRequest.wishlistCount,
      wishlistId: createdItem.id,
    }));
  };

  const removeWishlist = async (currentRequest: ExchangeRequestSummary, currentSession: AuthSession) => {
    if (currentRequest.wishlistId == null) {
      throw new Error('wishlistId is missing for a wishlisted exchange request.');
    }

    await authenticatedRequestWithRefresh(
      currentSession,
      setSession,
      (accessToken) => deleteExchangeWishlist(accessToken, currentRequest.wishlistId as number),
      clearSession,
    );

    updateRequestWishlistState(currentRequest.id, (request) => ({
      ...request,
      isWishlisted: false,
      wishlistCount: Math.max(0, request.wishlistCount - 1),
      wishlistId: null,
    }));
  };

  const toggleWishlist = async (currentRequest: ExchangeRequestSummary) => {
    if (!isLoggedIn || !session) {
      router.push(withReturnTo(appRoutes.authLogin, appRoutes.explore));
      return;
    }

    if (savingRequestIdsRef.current.has(currentRequest.id)) {
      return;
    }

    savingRequestIdsRef.current.add(currentRequest.id);
    setSavingRequestId(currentRequest.id);
    setActionError(null);
    setActionNotice(null);

    try {
      if (currentRequest.isWishlisted) {
        await removeWishlist(currentRequest, session);
        setActionNotice({
          message: '위시리스트에서 제거했습니다.',
          showWishlistLink: false,
        });
      } else {
        await createWishlist(currentRequest, session);
        setActionNotice({
          message: '위시리스트에 추가했습니다.',
          showWishlistLink: true,
        });
      }
    } catch (saveError) {
      setActionError(
        getDisplayErrorMessage(saveError, '위시리스트를 변경하지 못했습니다.', {
          forbidden: '위시리스트를 변경할 수 없습니다. 다시 로그인한 뒤 시도해 주세요.',
        }),
      );
    } finally {
      savingRequestIdsRef.current.delete(currentRequest.id);
      setSavingRequestId(null);
    }
  };

  const clearSearch = () => {
    setSearchText('');
    if (committedKeyword || pageParam !== DEFAULT_EXCHANGE_REQUEST_PAGE) {
      replaceListRoute({
        eventEndDate: eventEndDateParam || undefined,
        eventStartDate: eventStartDateParam || undefined,
        page: DEFAULT_EXCHANGE_REQUEST_PAGE,
        size: sizeParam,
        sort: sortParam,
      });
    }
  };

  const resetFilters = () => {
    setSearchText('');
    setEventStartDateText('');
    setEventEndDateText('');
    setFiltersExpanded(false);
    replaceListRoute({
      page: DEFAULT_EXCHANGE_REQUEST_PAGE,
      size: sizeParam,
      sort: sortParam,
    });
  };

  const changeSort = (sort: ExchangeRequestSortOption) => {
    if (sort === sortParam && pageParam === DEFAULT_EXCHANGE_REQUEST_PAGE) {
      setRetryIndex((current) => current + 1);
      return;
    }

    replaceListRoute({
      eventEndDate: eventEndDateParam || undefined,
      eventStartDate: eventStartDateParam || undefined,
      keyword: committedKeyword || undefined,
      page: DEFAULT_EXCHANGE_REQUEST_PAGE,
      size: sizeParam,
      sort,
    });
  };

  const loadMore = async () => {
    if (loading || loadingMore || !hasNext) {
      return;
    }

    setLoadingMore(true);
    setError(null);
    setActionError(null);
    setActionNotice(null);

    try {
      const nextPage = currentPage + 1;
      const listOptions = {
        eventEndDate: eventEndDateParam || undefined,
        eventStartDate: eventStartDateParam || undefined,
        keyword: committedKeyword || undefined,
        page: nextPage,
        size: sizeParam,
        sort: sortParam,
        status: statusParam,
      };
      const result = session
        ? await authenticatedRequestWithRefresh(
            session,
            setSession,
            (accessToken) => fetchExchangeRequestListWithSession(accessToken, listOptions),
            clearSession,
          )
        : await fetchExchangeRequestList(listOptions);

      setRequestPages((current) => {
        const nextPages = { ...current, [result.page]: result.content };
        listPageCache.set(appliedListKey, nextPages);
        return nextPages;
      });
      setCurrentPage(result.page);
      setHasNext(hasNextPage(result.page, result.size, result.totalElements, result.hasNext));
    } catch (loadError) {
      setActionError(getDisplayErrorMessage(loadError, '다음 교환글을 불러오지 못했습니다.'));
    } finally {
      setLoadingMore(false);
    }
  };

  if (!isHydrated) {
    return null;
  }

  return (
    <TabPage active="explore" contentContainerStyle={styles.content}>
      <View style={styles.discoveryShell}>
        <View style={styles.discoveryHeader}>
          <View style={styles.discoveryHeaderCopy}>
            <Text style={styles.discoveryTitle}>교환글 둘러보기</Text>
          </View>
        </View>

        <View style={styles.searchRow}>
          <View style={styles.searchField}>
            <Ionicons color={theme.colors.textSoft} name="search-outline" size={18} />
            <TextInput
              accessibilityLabel="교환글 검색어"
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setSearchText}
              onSubmitEditing={submitSearch}
              placeholder="공연명, 아티스트, 좌석 구역"
              placeholderTextColor={theme.colors.textSoft}
              returnKeyType="search"
              style={styles.searchInput}
              testID="explore-search-input"
              value={searchText}
            />
            {trimmedSearchText ? (
              <Pressable
                accessibilityLabel="검색어 지우기"
                accessibilityRole="button"
                onPress={clearSearch}
                style={styles.searchClear}
                testID="explore-search-clear"
              >
                <Ionicons color={theme.colors.textSoft} name="close-circle" size={18} />
              </Pressable>
            ) : null}
          </View>
          <Pressable
            accessibilityHint="현재 검색어와 조건으로 교환글을 검색"
            accessibilityLabel="검색 적용"
            accessibilityRole="button"
            onPress={submitSearch}
            style={styles.searchSubmit}
            testID="explore-search-submit"
          >
            <Ionicons color={theme.colors.white} name="arrow-forward" size={18} />
          </Pressable>
        </View>

        <View style={styles.controlRow}>
          <ScrollView
            contentContainerStyle={styles.sortRowContent}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.sortScroller}
          >
            {SORT_OPTIONS.map((option) => {
              const selected = option.value === sortParam;

              return (
                <Pressable
                  accessibilityHint={option.description}
                  accessibilityLabel={`${option.label} 정렬`}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  key={option.value}
                  onPress={() => changeSort(option.value)}
                  style={[styles.sortChip, selected ? styles.sortChipSelected : null]}
                  testID={`explore-sort-${option.value}`}
                >
                  <Text style={[styles.sortChipText, selected ? styles.sortChipTextSelected : null]}>{option.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable
            accessibilityLabel={filtersExpanded ? '기간 검색 닫기' : '기간 검색 열기'}
            accessibilityRole="button"
            onPress={() => setFiltersExpanded((current) => !current)}
            style={[styles.filterToggle, hasCommittedFilters ? styles.filterToggleActive : null]}
            testID="explore-filter-toggle"
          >
            <Ionicons color={hasCommittedFilters ? theme.colors.primaryDim : theme.colors.text} name="calendar-outline" size={15} />
            <Text style={[styles.filterToggleText, hasCommittedFilters ? styles.filterToggleTextActive : null]}>
              기간 검색
            </Text>
          </Pressable>
        </View>

        {filtersExpanded ? (
          <View style={styles.filterPanel}>
            <Calendar
              current={focusedCalendarMonth || undefined}
              enableSwipeMonths
              markedDates={markedDates}
              markingType="period"
              onDayPress={selectCalendarDate}
              style={styles.calendar}
              testID="explore-date-range-calendar"
              theme={{
                arrowColor: theme.colors.text,
                calendarBackground: theme.colors.card,
                dayTextColor: theme.colors.text,
                monthTextColor: theme.colors.text,
                selectedDayBackgroundColor: theme.colors.primary,
                selectedDayTextColor: theme.colors.white,
                textDayFontSize: 13,
                textDayHeaderFontSize: 11,
                textDayHeaderFontWeight: '600',
                textDisabledColor: theme.colors.textSoft,
                textMonthFontSize: 14,
                textMonthFontWeight: '700',
                textSectionTitleColor: theme.colors.textMuted,
                todayTextColor: theme.colors.primaryDim,
              }}
            />
            <View style={styles.fieldGrid}>
              <View style={styles.inlineFieldBlock}>
                <Text style={styles.filterLabel}>직접 입력</Text>
                <View style={styles.dateRangeRow}>
                  <View style={styles.inlineField}>
                    <Ionicons color={theme.colors.textSoft} name="calendar-outline" size={16} />
                    <TextInput
                      accessibilityLabel="시작일"
                      autoCapitalize="none"
                      autoCorrect={false}
                      inputMode="numeric"
                      onChangeText={setEventStartDateText}
                      onSubmitEditing={submitSearch}
                      placeholder="시작일 예: 2026. 5. 10"
                      placeholderTextColor={theme.colors.textSoft}
                      style={styles.inlineInput}
                      testID="explore-filter-event-start-date"
                      value={eventStartDateText}
                    />
                  </View>
                  <View style={styles.inlineField}>
                    <Ionicons color={theme.colors.textSoft} name="calendar-outline" size={16} />
                    <TextInput
                      accessibilityLabel="종료일"
                      autoCapitalize="none"
                      autoCorrect={false}
                      inputMode="numeric"
                      onChangeText={setEventEndDateText}
                      onSubmitEditing={submitSearch}
                      placeholder="종료일 예: 2026. 5. 12"
                      placeholderTextColor={theme.colors.textSoft}
                      style={styles.inlineInput}
                      testID="explore-filter-event-end-date"
                      value={eventEndDateText}
                    />
                  </View>
                </View>
                {dateInputError ? <Text style={styles.fieldError}>{dateInputError}</Text> : null}
              </View>
            </View>

            <View style={styles.filterActionRow}>
              <Button disabled={!canApplySearch} onPress={submitSearch} style={styles.flexAction} text="검색" />
              <Button
                disabled={!hasSearchQuery && !hasDraftFilters && !hasCommittedFilters}
                onPress={resetFilters}
                style={styles.flexAction}
                text="초기화"
                variant="secondary"
              />
            </View>
          </View>
        ) : null}
      </View>

      {loading ? <LoadingState message="교환글 목록을 불러오는 중입니다." style={styles.helperText} /> : null}

      {error ? (
        <StatusStateCard
          description={error}
          footer={
            <>
              <Button onPress={() => setRetryIndex((current) => current + 1)} text="다시 시도" />
              <Button onPress={() => router.replace(appRoutes.home)} text="홈으로 이동" variant="secondary" />
            </>
          }
          title="교환글을 불러오지 못했습니다."
          tone="error"
        />
      ) : null}

      {actionError ? <Text style={styles.actionError}>{actionError}</Text> : null}

      {actionNotice ? (
        <View style={styles.actionNotice}>
          <Text style={styles.actionNoticeText}>{actionNotice.message}</Text>
          {actionNotice.showWishlistLink ? (
            <Button onPress={() => router.push(appRoutes.exchangeWishlist)} text="내 위시리스트 보기" variant="secondary" />
          ) : null}
        </View>
      ) : null}

      {!loading && !error && !hasSearchQuery && !hasCommittedFilters && requests.length === 0 ? (
        <StatusStateCard
          description="새 교환글이 올라오면 여기에 표시됩니다."
          footer={<Button onPress={() => router.replace(appRoutes.home)} text="홈으로 이동" variant="secondary" />}
          title="표시할 교환글이 없습니다."
        />
      ) : !loading && !error && (hasSearchQuery || hasCommittedFilters) && requests.length === 0 ? (
        <StatusStateCard
          description="검색어를 바꾸거나 필터를 줄여 다시 시도하세요. 필요하면 전체 초기화로 처음부터 다시 볼 수 있습니다."
          footer={<Button onPress={resetFilters} text="조건 지우기" variant="secondary" />}
          title="검색 결과가 없습니다."
        />
      ) : (
        <View style={styles.list}>
          {requests.map((request) => (
            <ExchangeRequestListCard
              key={request.id}
              actionLabel={!isLoggedIn ? '로그인 후 관심 목록에 추가' : request.isWishlisted ? '관심 목록에서 제거' : '관심 목록에 추가'}
              loading={savingRequestId === request.id}
              onPressDetail={() => router.push(`/exchange-requests/${request.id}`)}
              onToggleWishlist={() => void toggleWishlist(request)}
              request={request}
              wishlisted={request.isWishlisted}
            />
          ))}
          {loadingMore ? <LoadingState message="다음 교환글을 더 불러오는 중입니다." style={styles.helperText} /> : null}
          {!loading && !error && requests.length > 0 ? (
            <Button
              disabled={!hasNext}
              loading={loadingMore}
              onPress={() => void loadMore()}
              text={hasNext ? '더보기' : '마지막 목록입니다'}
              variant="secondary"
            />
          ) : null}
        </View>
      )}
    </TabPage>
  );
}

const styles = StyleSheet.create({
  actionError: {
    color: theme.colors.errorContainer,
    fontSize: 13,
    lineHeight: 19,
  },
  actionNotice: {
    backgroundColor: theme.colors.secondaryContainer,
    borderColor: theme.colors.border,
    borderRadius: 20,
    borderWidth: 1,
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  actionNoticeText: {
    color: theme.colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  calendar: {
    borderBottomColor: theme.colors.border,
    borderBottomWidth: 1,
    paddingBottom: 8,
  },
  content: {
    gap: 12,
    paddingBottom: 110,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  controlRow: {
    gap: 10,
  },
  discoveryHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'space-between',
  },
  discoveryHeaderCopy: {
    flex: 1,
    gap: 4,
  },
  discoveryShell: {
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    gap: 9,
    overflow: 'hidden',
    padding: 12,
    position: 'relative',
  },
  discoveryTitle: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.3,
    lineHeight: 21,
  },
  dateRangeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  fieldGrid: {
    gap: 10,
  },
  fieldError: {
    color: theme.colors.dangerText,
    fontSize: 12,
    lineHeight: 17,
  },
  filterActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  filterLabel: {
    color: theme.colors.text,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 16,
  },
  filterPanel: {
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    gap: 10,
    padding: 12,
  },
  filterToggle: {
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: 34,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  filterToggleActive: {
    backgroundColor: theme.colors.primaryContainer,
    borderColor: theme.colors.primaryContainer,
  },
  filterToggleText: {
    color: theme.colors.text,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
  },
  filterToggleTextActive: {
    color: theme.colors.primaryDim,
  },
  flexAction: {
    flex: 1,
  },
  helperText: {
    color: theme.colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  inlineField: {
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    minHeight: 42,
    paddingHorizontal: 12,
  },
  inlineFieldBlock: {
    gap: 6,
  },
  inlineInput: {
    color: theme.colors.text,
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    paddingVertical: 0,
  },
  list: {
    gap: 12,
  },
  searchClear: {
    alignItems: 'center',
    flexShrink: 0,
    justifyContent: 'center',
    minHeight: 44,
    minWidth: 44,
  },
  searchField: {
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    minHeight: 44,
    minWidth: 0,
    paddingHorizontal: 12,
  },
  searchInput: {
    color: theme.colors.text,
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    minWidth: 0,
    paddingVertical: 0,
  },
  searchRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  searchSubmit: {
    alignItems: 'center',
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.md,
    flexShrink: 0,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  sortChip: {
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  sortChipSelected: {
    backgroundColor: theme.colors.primaryContainer,
    borderColor: theme.colors.primaryContainer,
    borderWidth: 1,
  },
  sortChipText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 16,
  },
  sortChipTextSelected: {
    color: theme.colors.primaryDim,
  },
  sortRowContent: {
    flexDirection: 'row',
    gap: 8,
    paddingRight: 2,
  },
  sortScroller: {
    flexGrow: 0,
    width: '100%',
  },
});
