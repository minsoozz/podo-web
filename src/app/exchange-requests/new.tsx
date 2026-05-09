import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Calendar, LocaleConfig, type DateData } from 'react-native-calendars';

import { createExchangeRequest } from '@/entities/exchange-request/api/exchange-request-api';
import { authenticatedRequestWithRefresh } from '@/features/auth/api/auth-api';
import { useAuth } from '@/features/auth/providers/auth-provider';
import { getDisplayErrorMessage } from '@/shared/api/client';
import { appRoutes } from '@/shared/config/routes';
import { theme } from '@/shared/config/theme';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { TabPage } from '@/shared/ui/tab-page';

LocaleConfig.locales.ko = {
  dayNames: ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'],
  dayNamesShort: ['일', '월', '화', '수', '목', '금', '토'],
  monthNames: ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'],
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

function normalizeLocalDateTime(date: string, hour: string, minute: string) {
  if (!date.trim() || !hour.trim() || !minute.trim()) {
    return '';
  }

  const paddedHour = hour.padStart(2, '0');
  const paddedMinute = minute.padStart(2, '0');
  const normalized = `${date}T${paddedHour}:${paddedMinute}:00`;
  const parsed = new Date(normalized);

  if (Number.isNaN(parsed.getTime())) {
    return '';
  }

  return normalized;
}

function StepHeader({
  description,
  step,
  title,
}: {
  description: string;
  step: number;
  title: string;
}) {
  return (
    <View style={styles.stepHeader}>
      <Text style={styles.stepBadge}>STEP {step}/3</Text>
      <Text style={styles.groupTitle}>{title}</Text>
      <Text style={styles.stepDescription}>{description}</Text>
    </View>
  );
}

function SectionHeader({
  description,
  title,
}: {
  description: string;
  title: string;
}) {
  return (
    <View style={styles.stepHeader}>
      <Text style={styles.groupTitle}>{title}</Text>
      <Text style={styles.stepDescription}>{description}</Text>
    </View>
  );
}

export default function NewExchangeRequestScreen() {
  const { clearSession, isHydrated, isLoggedIn, session, setSession } = useAuth();
  const [eventName, setEventName] = useState('');
  const [artistName, setArtistName] = useState('');
  const [selectedDate, setSelectedDate] = useState(todayKey());
  const [visibleYear, setVisibleYear] = useState(Number(todayKey().slice(0, 4)));
  const [visibleMonth, setVisibleMonth] = useState(Number(todayKey().slice(5, 7)));
  const [hour, setHour] = useState('19');
  const [minute, setMinute] = useState('30');
  const [venueSection, setVenueSection] = useState('');
  const [seatRow, setSeatRow] = useState('');
  const [seatNumber, setSeatNumber] = useState('');
  const [desiredSection, setDesiredSection] = useState('');
  const [desiredRow, setDesiredRow] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formStep, setFormStep] = useState(1);

  if (!isHydrated) {
    return null;
  }

  if (!isLoggedIn || !session) {
    return (
      <TabPage active="register" contentContainerStyle={styles.content}>
        <Card style={styles.guestCard} tone="soft">
          <View style={styles.guestIconWrap}>
            <Ionicons color={theme.colors.onTertiaryContainer} name="ticket-outline" size={24} />
          </View>
          <Text style={styles.guestTitle}>로그인 후 내 좌석 정보를 안전하게 등록할 수 있습니다.</Text>
          <Text style={styles.guestDescription}>
            등록 전에 공연과 교환글은 계속 둘러볼 수 있습니다. 로그인하면 작성하려던 등록 화면으로 자연스럽게 돌아옵니다.
          </Text>
          <View style={styles.guestFeatureList}>
            <Text style={styles.guestFeature}>실명 기반 계정으로 교환 신뢰도 확보</Text>
            <Text style={styles.guestFeature}>좌석 정보와 희망 조건 등록</Text>
            <Text style={styles.guestFeature}>등록 후 상세 화면에서 채팅 협의 시작</Text>
          </View>
          <Button
            onPress={() => router.push(`${appRoutes.authLogin}?returnTo=${encodeURIComponent(appRoutes.exchangeNew)}`)}
            text="로그인하고 등록 시작"
          />
          <Button onPress={() => router.push(appRoutes.explore)} text="먼저 교환글 둘러보기" variant="secondary" />
        </Card>
      </TabPage>
    );
  }

  const validateStep = (step: number) => {
    const normalizedDateTime = normalizeLocalDateTime(selectedDate, hour, minute);

    if (step === 1) {
      if (!eventName.trim() || !normalizedDateTime) {
        setError('공연명과 공연 일시를 입력해 주세요.');
        return false;
      }

      const parsedHour = Number(hour);
      const parsedMinute = Number(minute);

      if (!Number.isInteger(parsedHour) || parsedHour < 0 || parsedHour > 23 || !Number.isInteger(parsedMinute) || parsedMinute < 0 || parsedMinute > 59) {
        setError('공연 시간은 24시간 형식으로 정확히 입력해 주세요.');
        return false;
      }
    }

    if (step === 2 && (!venueSection.trim() || !seatRow.trim() || !seatNumber.trim())) {
      setError('보유 좌석의 구역, 열, 번호를 모두 입력해 주세요.');
      return false;
    }

    setError(null);
    return true;
  };

  const goNextStep = () => {
    if (!validateStep(formStep)) {
      return;
    }

    setFormStep((current) => Math.min(3, current + 1));
  };

  const goPreviousStep = () => {
    setError(null);
    setFormStep((current) => Math.max(1, current - 1));
  };

  const handleSubmit = async () => {
    const normalizedDateTime = normalizeLocalDateTime(selectedDate, hour, minute);

    if (!validateStep(1) || !validateStep(2)) {
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const created = await authenticatedRequestWithRefresh(session, setSession, (accessToken) =>
        createExchangeRequest(accessToken, {
          artistName: artistName.trim() || undefined,
          desiredRow: desiredRow.trim() || undefined,
          desiredSection: desiredSection.trim() || undefined,
          eventDateTime: normalizedDateTime,
          eventName: eventName.trim(),
          note: note.trim() || undefined,
          seatNumber: seatNumber.trim(),
          seatRow: seatRow.trim(),
          venueSection: venueSection.trim(),
        }), clearSession,
      );

      router.replace(`/exchange-requests/${created.id}`);
    } catch (submitError) {
      setError(getDisplayErrorMessage(submitError, '교환 등록에 실패했습니다. 입력값을 다시 확인해 주세요.', {
        forbidden: '교환글을 등록할 수 없습니다. 다시 로그인한 뒤 시도해 주세요.',
      }));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <TabPage active="register" contentContainerStyle={styles.content}>
      {formStep === 1 ? (
        <>
          <Card style={styles.group} tone="soft">
            <StepHeader description="교환글을 찾는 사용자가 가장 먼저 확인하는 정보입니다." step={1} title="공연 정보" />
            <TextInput
              accessibilityLabel="공연명"
              onChangeText={setEventName}
              placeholder="공연명"
              placeholderTextColor={theme.colors.textSoft}
              style={styles.input}
              value={eventName}
            />
            <TextInput
              accessibilityLabel="아티스트명"
              onChangeText={setArtistName}
              placeholder="아티스트명"
              placeholderTextColor={theme.colors.textSoft}
              style={styles.input}
              value={artistName}
            />
          </Card>

          <Card style={styles.calendarCard} tone="soft">
            <View style={styles.calendarHeaderBlock}>
              <SectionHeader description="날짜를 고르고 시간을 24시간 형식으로 입력하세요." title="공연 일시" />
            </View>
            <View style={styles.calendarWrap}>
              <Calendar
                current={`${visibleYear}-${String(visibleMonth).padStart(2, '0')}-01`}
                enableSwipeMonths
                markedDates={{
                  [selectedDate]: {
                    selected: true,
                    selectedColor: theme.colors.primary,
                  },
                }}
                onDayPress={(day: DateData) => setSelectedDate(day.dateString)}
                onMonthChange={(month) => {
                  setVisibleYear(month.year);
                  setVisibleMonth(month.month);
                }}
                theme={{
                  arrowColor: theme.colors.primary,
                  backgroundColor: theme.colors.card,
                  calendarBackground: theme.colors.card,
                  dayTextColor: theme.colors.text,
                  monthTextColor: theme.colors.text,
                  selectedDayBackgroundColor: theme.colors.primary,
                  selectedDayTextColor: theme.colors.white,
                  todayTextColor: theme.colors.primary,
                  textDayFontWeight: '500',
                  textMonthFontSize: 16,
                  textMonthFontWeight: '700',
                }}
              />
            </View>
            <View style={styles.calendarFooter}>
              <View style={styles.timeRow}>
                <View style={styles.timeField}>
                  <Text style={styles.timeLabel}>시간</Text>
                  <TextInput
                    accessibilityLabel="공연 시간"
                    keyboardType="number-pad"
                    maxLength={2}
                    onChangeText={setHour}
                    placeholder="19"
                    placeholderTextColor={theme.colors.textSoft}
                    style={styles.timeInput}
                    value={hour}
                  />
                </View>
                <Text style={styles.timeDivider}>:</Text>
                <View style={styles.timeField}>
                  <Text style={styles.timeLabel}>분</Text>
                  <TextInput
                    accessibilityLabel="공연 분"
                    keyboardType="number-pad"
                    maxLength={2}
                    onChangeText={setMinute}
                    placeholder="30"
                    placeholderTextColor={theme.colors.textSoft}
                    style={styles.timeInput}
                    value={minute}
                  />
                </View>
              </View>
              <Text style={styles.selectedDateText}>
                {selectedDate} {hour.padStart(2, '0')}:{minute.padStart(2, '0')}
              </Text>
            </View>
          </Card>
        </>
      ) : null}

      {formStep === 2 ? (
        <Card style={styles.group} tone="soft">
          <StepHeader description="실제 보유 좌석을 정확히 입력해야 상세와 채팅에서 혼선이 줄어듭니다." step={2} title="보유 좌석 정보" />
          <View style={styles.seatRow}>
            <TextInput
              accessibilityLabel="보유 좌석 구역"
              onChangeText={setVenueSection}
              placeholder="구역"
              placeholderTextColor={theme.colors.textSoft}
              style={styles.seatInput}
              value={venueSection}
            />
            <TextInput
              accessibilityLabel="보유 좌석 열"
              onChangeText={setSeatRow}
              placeholder="열"
              placeholderTextColor={theme.colors.textSoft}
              style={styles.seatInput}
              value={seatRow}
            />
            <TextInput
              accessibilityLabel="보유 좌석 번호"
              onChangeText={setSeatNumber}
              placeholder="번호"
              placeholderTextColor={theme.colors.textSoft}
              style={styles.seatInput}
              value={seatNumber}
            />
          </View>
        </Card>
      ) : null}

      {formStep === 3 ? (
        <Card style={styles.group} tone="soft">
          <StepHeader description="원하는 교환 조건과 짧은 메모를 남기면 상대가 제안 가능 여부를 빠르게 판단할 수 있습니다." step={3} title="희망 조건 및 메모" />
          <View style={styles.seatRow}>
            <TextInput
              accessibilityLabel="희망 구역"
              onChangeText={setDesiredSection}
              placeholder="희망 구역"
              placeholderTextColor={theme.colors.textSoft}
              style={styles.seatInput}
              value={desiredSection}
            />
            <TextInput
              accessibilityLabel="희망 열"
              onChangeText={setDesiredRow}
              placeholder="희망 열"
              placeholderTextColor={theme.colors.textSoft}
              style={styles.seatInput}
              value={desiredRow}
            />
          </View>
          <TextInput
            accessibilityLabel="교환 메모"
            maxLength={500}
            multiline
            onChangeText={setNote}
            placeholder="예: 같은 회차 안에서 통로석이면 우선 협의하고 싶어요."
            placeholderTextColor={theme.colors.textSoft}
            style={[styles.input, styles.memoInput]}
            textAlignVertical="top"
            value={note}
          />
          <Text style={styles.helperText}>{note.length}/500자</Text>
          <View style={styles.noteHint}>
            <Ionicons color={theme.colors.primary} name="information-circle-outline" size={16} />
            <Text style={styles.noteHintText}>티켓 이미지 업로드는 선택 사항입니다. 지금은 이미지 없이도 등록할 수 있습니다.</Text>
          </View>
        </Card>
      ) : null}

      {error ? (
        <Card style={styles.errorCard} tone="soft">
          <Text style={styles.errorTitle}>교환 등록을 진행하지 못했습니다.</Text>
          <Text style={styles.errorText}>{error}</Text>
        </Card>
      ) : null}

      <View style={styles.stepActionRow}>
        {formStep > 1 ? <Button onPress={goPreviousStep} text="이전" variant="secondary" /> : null}
        {formStep < 3 ? (
          <Button onPress={goNextStep} text="다음" />
        ) : (
          <Button loading={submitting} onPress={handleSubmit} text="교환 등록하기" />
        )}
      </View>
    </TabPage>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 14,
    paddingBottom: 120,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  errorCard: {
    gap: 6,
  },
  errorText: {
    color: theme.colors.errorContainer,
    fontSize: 13,
    lineHeight: 19,
  },
  errorTitle: {
    color: theme.colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  calendarWrap: {
    backgroundColor: theme.colors.card,
    borderRadius: 18,
    overflow: 'hidden',
  },
  calendarCard: {
    gap: 0,
    padding: 0,
  },
  calendarFooter: {
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 16,
    paddingTop: 14,
  },
  calendarHeaderBlock: {
    gap: 4,
    paddingHorizontal: 16,
    paddingBottom: 12,
    paddingTop: 16,
  },
  group: {
    gap: 10,
  },
  groupTitle: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
  },
  guestCard: {
    gap: 12,
    paddingVertical: 20,
  },
  guestDescription: {
    color: theme.colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  guestFeature: {
    color: theme.colors.text,
    fontSize: 13,
    lineHeight: 18,
  },
  guestFeatureList: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.md,
    gap: 8,
    padding: 14,
  },
  guestIconWrap: {
    alignItems: 'center',
    backgroundColor: theme.colors.tertiaryContainer,
    borderRadius: 16,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  guestTitle: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  input: {
    backgroundColor: theme.colors.card,
    borderRadius: 14,
    color: theme.colors.text,
    fontSize: 15,
    paddingHorizontal: 12,
    paddingVertical: 13,
  },
  helperText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  memoInput: {
    minHeight: 104,
  },
  noteHint: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  noteHintText: {
    color: theme.colors.textMuted,
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  seatInput: {
    backgroundColor: theme.colors.card,
    borderRadius: 14,
    color: theme.colors.text,
    flex: 1,
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  seatRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  selectedDateText: {
    color: theme.colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  stepBadge: {
    color: theme.colors.primary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
    lineHeight: 15,
  },
  stepDescription: {
    color: theme.colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  stepHeader: {
    gap: 3,
  },
  stepActionRow: {
    gap: 10,
  },
  timeDivider: {
    color: theme.colors.text,
    fontSize: 24,
    fontWeight: '700',
    paddingTop: 22,
  },
  timeField: {
    flex: 1,
    gap: 6,
    minWidth: 120,
  },
  timeInput: {
    backgroundColor: theme.colors.card,
    borderRadius: 14,
    color: theme.colors.text,
    fontSize: 16,
    paddingHorizontal: 12,
    paddingVertical: 12,
    textAlign: 'center',
  },
  timeLabel: {
    color: theme.colors.textSoft,
    fontSize: 12,
    fontWeight: '700',
  },
  timeRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 10,
  },
});
