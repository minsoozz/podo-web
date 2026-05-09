import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import type { ConcertEventResponse, ConcertEventSummary } from '@/entities/concert-event/model/concert-event';
import { getConcertEventStatusLabel } from '@/shared/lib/display-labels';
import { theme } from '@/shared/config/theme';

const statusStyles: Record<string, { backgroundColor: string; color: string }> = {
  CANCELLED: { backgroundColor: theme.colors.dangerContainer, color: theme.colors.dangerText },
  ENDED: { backgroundColor: theme.colors.adminMutedSurface, color: theme.colors.adminTextMuted },
  POSTPONED: { backgroundColor: theme.colors.warningContainer, color: theme.colors.warningText },
  PUBLISHED: { backgroundColor: theme.colors.successContainer, color: theme.colors.successText },
  DRAFT: { backgroundColor: theme.colors.adminMutedSurface, color: theme.colors.adminTextMuted },
  SCHEDULED: { backgroundColor: theme.colors.infoContainer, color: theme.colors.infoText },
  HIDDEN: { backgroundColor: theme.colors.hiddenContainer, color: theme.colors.hiddenText },
};

function getTimeLabel(event: ConcertEventSummary | ConcertEventResponse) {
  return event.eventDateTime.slice(11, 16);
}

interface ConcertEventCardProps {
  event: ConcertEventSummary | ConcertEventResponse;
  onPress?: () => void;
  subtitle?: string;
}

export function ConcertEventCard({ event, onPress, subtitle }: ConcertEventCardProps) {
  const status = statusStyles[event.status] ?? statusStyles.SCHEDULED;
  const body = (
    <>
      <View style={styles.poster}>
        {event.posterImageUrl ? (
          <Image source={{ uri: event.posterImageUrl }} style={styles.posterImage} />
        ) : (
          <View style={[styles.posterFill, { backgroundColor: theme.colors.adminTextSubtle }]} />
        )}
      </View>
      <View style={styles.body}>
        <View style={styles.headRow}>
          <Text style={styles.artist}>{event.artistName}</Text>
          <View style={[styles.statusChip, { backgroundColor: status.backgroundColor }]}>
            <Text style={[styles.statusText, { color: status.color }]}>{getConcertEventStatusLabel(event.status)}</Text>
          </View>
        </View>
        <Text style={styles.title}>{event.eventName}</Text>
        <Text style={styles.meta}>
          {event.venueName} · {getTimeLabel(event)} · {event.timezone}
        </Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {onPress ? <Ionicons color={theme.colors.adminTextSubtle} name="chevron-forward" size={18} /> : null}
    </>
  );

  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed ? styles.cardPressed : null]}>
        {body}
      </Pressable>
    );
  }

  return <View style={styles.card}>{body}</View>;
}

const styles = StyleSheet.create({
  artist: {
    color: theme.colors.adminTextMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  body: {
    flex: 1,
    gap: 2,
  },
  card: {
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: 18,
    flexDirection: 'row',
    gap: 12,
    padding: 12,
  },
  cardPressed: {
    opacity: 0.85,
  },
  headRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  meta: {
    color: theme.colors.adminTextSoft,
    fontSize: 12,
    fontWeight: '500',
  },
  poster: {
    borderRadius: 14,
    height: 56,
    overflow: 'hidden',
    width: 56,
  },
  posterFill: {
    flex: 1,
  },
  posterImage: {
    height: '100%',
    width: '100%',
  },
  statusChip: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
  },
  subtitle: {
    color: theme.colors.calendarAccent,
    fontSize: 11,
    fontWeight: '600',
  },
  title: {
    color: theme.colors.adminText,
    fontSize: 14,
    fontWeight: '800',
  },
});
