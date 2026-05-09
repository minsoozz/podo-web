import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import {
  concertEventStatuses,
  concertEventVisibilities,
  type AdminCreateConcertEventRequest,
} from '@/entities/concert-event/model/concert-event';
import {
  getConcertEventStatusLabel,
  getConcertEventVisibilityLabel,
} from '@/shared/lib/display-labels';
import { theme } from '@/shared/config/theme';

export interface ConcertEventEditorValues extends AdminCreateConcertEventRequest {
  sourceLink?: string;
}

interface ConcertEventEditorProps {
  disabled?: boolean;
  onChange: (next: ConcertEventEditorValues) => void;
  onSubmit: () => void;
  submitLabel: string;
  values: ConcertEventEditorValues;
}

export function ConcertEventEditor({
  disabled,
  onChange,
  onSubmit,
  submitLabel,
  values,
}: ConcertEventEditorProps) {
  return (
    <View style={styles.form}>
      <View style={styles.section}>
        <StepHeader description="공개 상세와 캘린더에서 검색·노출되는 필수 정보입니다." step={1} title="기본 공연 정보" />
        <View style={styles.field}>
          <Text style={styles.label}>아티스트명</Text>
          <TextInput
            accessibilityLabel="아티스트명"
            editable={!disabled}
            onChangeText={(text) => onChange({ ...values, artistName: text })}
            placeholder="예: IU"
            placeholderTextColor={theme.colors.adminTextSubtle}
            style={styles.input}
            value={values.artistName}
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>공연명</Text>
          <TextInput
            accessibilityLabel="공연명"
            editable={!disabled}
            onChangeText={(text) => onChange({ ...values, eventName: text })}
            placeholder="예: IU Encore Concert"
            placeholderTextColor={theme.colors.adminTextSubtle}
            style={styles.input}
            value={values.eventName}
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>공연장</Text>
          <TextInput
            accessibilityLabel="공연장"
            editable={!disabled}
            onChangeText={(text) => onChange({ ...values, venueName: text })}
            placeholder="예: KSPO DOME"
            placeholderTextColor={theme.colors.adminTextSubtle}
            style={styles.input}
            value={values.venueName}
          />
        </View>
        <View style={styles.row}>
          <View style={styles.rowItem}>
            <Text style={styles.label}>일시</Text>
            <TextInput
              accessibilityLabel="공연 일시"
              editable={!disabled}
              onChangeText={(text) => onChange({ ...values, eventDateTime: text })}
              placeholder="2026-04-01T19:30:00"
              placeholderTextColor={theme.colors.adminTextSubtle}
              style={styles.input}
              value={values.eventDateTime}
            />
          </View>
          <View style={styles.rowItem}>
            <Text style={styles.label}>timezone</Text>
            <TextInput
              accessibilityLabel="공연 시간대"
              editable={!disabled}
              onChangeText={(text) => onChange({ ...values, timezone: text })}
              placeholder="Asia/Seoul"
              placeholderTextColor={theme.colors.adminTextSubtle}
              style={styles.input}
              value={values.timezone}
            />
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <StepHeader description="운영자가 공개 범위와 사용자가 확인할 링크·설명을 결정합니다." step={2} title="공개 상태와 링크" />
        <View style={styles.field}>
          <Text style={styles.label}>상태</Text>
          <View style={styles.chipRow}>
            {concertEventStatuses.map((status) => (
              <Pressable
                accessibilityLabel={`${getConcertEventStatusLabel(status)} 상태`}
                accessibilityRole="button"
                accessibilityState={{ selected: values.status === status }}
                key={status}
                disabled={disabled}
                onPress={() => onChange({ ...values, status })}
                style={[styles.chip, values.status === status && styles.chipActive]}
              >
                <Text style={[styles.chipText, values.status === status && styles.chipTextActive]}>
                  {getConcertEventStatusLabel(status)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>공개 상태</Text>
          <View style={styles.chipRow}>
            {concertEventVisibilities.map((visibility) => (
              <Pressable
                accessibilityLabel={`${getConcertEventVisibilityLabel(visibility)} 공개 상태`}
                accessibilityRole="button"
                accessibilityState={{ selected: values.visibility === visibility }}
                key={visibility}
                disabled={disabled}
                onPress={() => onChange({ ...values, visibility })}
                style={[styles.chip, values.visibility === visibility && styles.chipActive]}
              >
                <Text style={[styles.chipText, values.visibility === visibility && styles.chipTextActive]}>
                  {getConcertEventVisibilityLabel(visibility)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>포스터 이미지 URL</Text>
          <TextInput
            accessibilityLabel="포스터 이미지 URL"
            editable={!disabled}
            onChangeText={(text) => onChange({ ...values, posterImageUrl: text })}
            placeholder="https://..."
            placeholderTextColor={theme.colors.adminTextSubtle}
            style={styles.input}
            value={values.posterImageUrl ?? ''}
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>예매 오픈 시각</Text>
          <TextInput
            accessibilityLabel="예매 오픈 시각"
            editable={!disabled}
            onChangeText={(text) => onChange({ ...values, reservationOpenAt: text })}
            placeholder="2026-03-20T20:00:00"
            placeholderTextColor={theme.colors.adminTextSubtle}
            style={styles.input}
            value={values.reservationOpenAt ?? ''}
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>예매 URL</Text>
          <TextInput
            accessibilityLabel="예매 URL"
            editable={!disabled}
            onChangeText={(text) => onChange({ ...values, bookingUrl: text })}
            placeholder="https://booking.example.com"
            placeholderTextColor={theme.colors.adminTextSubtle}
            style={styles.input}
            value={values.bookingUrl ?? ''}
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>설명</Text>
          <TextInput
            accessibilityLabel="공연 설명"
            editable={!disabled}
            multiline
            numberOfLines={4}
            onChangeText={(text) => onChange({ ...values, description: text })}
            placeholder="공연 안내를 입력하세요"
            placeholderTextColor={theme.colors.adminTextSubtle}
            style={[styles.input, styles.textArea]}
            textAlignVertical="top"
            value={values.description ?? ''}
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>원본 링크</Text>
          <TextInput
            accessibilityLabel="원본 링크"
            editable={!disabled}
            onChangeText={(text) => onChange({ ...values, sourceLink: text })}
            placeholder="https://source.example.com"
            placeholderTextColor={theme.colors.adminTextSubtle}
            style={styles.input}
            value={values.sourceLink ?? ''}
          />
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={onSubmit}
        style={({ pressed }) => [styles.submit, pressed ? styles.submitPressed : null]}
      >
        <Text style={styles.submitText}>{submitLabel}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    backgroundColor: theme.colors.adminSurface,
    borderColor: theme.colors.adminBorder,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipActive: {
    backgroundColor: theme.colors.calendarAccent,
    borderColor: theme.colors.calendarAccent,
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
  field: {
    gap: 8,
  },
  form: {
    gap: 16,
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
    letterSpacing: 0.3,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  rowItem: {
    flex: 1,
    gap: 8,
  },
  section: {
    borderColor: theme.colors.adminBorder,
    borderRadius: 18,
    borderWidth: 1,
    gap: 14,
    padding: 14,
  },
  stepBadge: {
    color: theme.colors.calendarAccent,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  stepDescription: {
    color: theme.colors.adminTextSoft,
    fontSize: 12,
    lineHeight: 18,
  },
  stepHeader: {
    gap: 4,
  },
  stepTitle: {
    color: theme.colors.adminHero,
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 22,
  },
  submit: {
    alignItems: 'center',
    backgroundColor: theme.colors.calendarAccent,
    borderRadius: 16,
    paddingVertical: 14,
  },
  submitPressed: {
    opacity: 0.88,
  },
  submitText: {
    color: theme.colors.white,
    fontSize: 15,
    fontWeight: '800',
  },
  textArea: {
    minHeight: 96,
  },
});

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
      <Text style={styles.stepBadge}>STEP {step}/2</Text>
      <Text style={styles.stepTitle}>{title}</Text>
      <Text style={styles.stepDescription}>{description}</Text>
    </View>
  );
}
