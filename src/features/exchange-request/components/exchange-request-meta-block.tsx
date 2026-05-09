import { StyleSheet, Text, View } from 'react-native';

import type { ExchangeRequestBase } from '@/entities/exchange-request/model/exchange-request';
import { formatChatTimestamp, formatKoreanDateTime, getExchangeStatusLabel } from '@/shared/lib/display-labels';
import { theme } from '@/shared/config/theme';

interface ExchangeRequestMetaBlockProps {
  request: ExchangeRequestBase;
  titleLines?: number;
  variant?: 'default' | 'hero' | 'list';
}

interface MetaItem {
  key: string;
  label: string;
  tone?: 'default' | 'soft';
  value: string;
}

export function ExchangeRequestMetaBlock({
  request,
  titleLines = 2,
  variant = 'default',
}: ExchangeRequestMetaBlockProps) {
  const metaItems: MetaItem[] = [
    {
      key: 'eventDateTime',
      label: '공연 일시',
      value: formatKoreanDateTime(request.eventDateTime),
    },
    {
      key: 'currentSeat',
      label: '현재 좌석',
      value: formatSeat([request.venueSection, request.seatRow, request.seatNumber]),
    },
    {
      key: 'desiredSeat',
      label: '희망 좌석',
      value: formatSeat([request.desiredSection, request.desiredRow]),
    },
  ];

  return (
    <View style={[styles.body, variant === 'hero' ? styles.bodyHero : null]}>
      <View style={styles.titleBlock}>
        <Text numberOfLines={titleLines} style={[styles.title, variant === 'hero' ? styles.titleHero : null]}>{request.eventName}</Text>
        {request.artistName ? <Text style={styles.artist}>{request.artistName}</Text> : null}
      </View>
      <View style={styles.statusRow}>
        <StatusBadge label={getExchangeStatusLabel(request.status)} />
        <Text style={styles.statusHint}>등록 {formatChatTimestamp(request.createdAt)}</Text>
      </View>
      {variant === 'hero' ? (
        <View style={styles.heroGrid}>
          {metaItems.slice(0, 3).map((item) => (
            <View key={item.key} style={styles.heroItem}>
              <Text style={styles.heroLabel}>{item.label}</Text>
              <Text numberOfLines={2} style={styles.heroValue}>{item.value}</Text>
            </View>
          ))}
        </View>
      ) : (
        metaItems.map((item) => (
          <MetaText key={item.key} item={item} variant={variant} />
        ))
      )}
    </View>
  );
}

function StatusBadge({ label }: { label: string }) {
  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>{label}</Text>
    </View>
  );
}

function MetaText({ item, variant }: { item: MetaItem; variant: 'default' | 'list' }) {
  return (
    <Text
      numberOfLines={variant === 'list' ? 1 : 2}
      style={[
        item.tone === 'soft' ? styles.subDetail : styles.detail,
        variant === 'list' ? styles.detailList : null,
      ]}
    >
      {item.label} {item.value}
    </Text>
  );
}

function formatSeat(parts: (string | null | undefined)[]) {
  return parts.map((part) => part ?? '-').join(' / ');
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: theme.colors.secondaryContainer,
    borderRadius: theme.radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: {
    color: theme.colors.primary,
    fontSize: 11,
    fontWeight: '800',
  },
  body: {
    gap: 6,
  },
  bodyHero: {
    gap: 12,
  },
  detail: {
    color: theme.colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  detailList: {
    lineHeight: 18,
  },
  artist: {
    color: theme.colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  heroGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  heroItem: {
    backgroundColor: theme.colors.surfaceLow,
    borderRadius: theme.radius.md,
    gap: 4,
    minHeight: 76,
    paddingHorizontal: 12,
    paddingVertical: 12,
    width: '48%',
  },
  heroLabel: {
    color: theme.colors.textSoft,
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 16,
  },
  heroValue: {
    color: theme.colors.text,
    fontSize: 15,
    fontWeight: '800',
    lineHeight: 20,
  },
  subDetail: {
    color: theme.colors.textSoft,
    fontSize: 12,
    lineHeight: 17,
  },
  statusHint: {
    color: theme.colors.textSoft,
    fontSize: 12,
    lineHeight: 16,
  },
  statusRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
  },
  title: {
    color: theme.colors.text,
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 22,
  },
  titleBlock: {
    gap: 4,
  },
  titleHero: {
    fontSize: 22,
    lineHeight: 28,
  },
});
