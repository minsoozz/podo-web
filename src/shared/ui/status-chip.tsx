import { StyleSheet, Text, View } from 'react-native';

import { theme } from '@/shared/config/theme';

type ChipTone = 'default' | 'primary' | 'success' | 'warning' | 'muted';

interface StatusChipProps {
  label: string;
  tone?: ChipTone;
}

const toneStyles = {
  default: {
    backgroundColor: theme.colors.surfaceLow,
    color: theme.colors.text,
    borderColor: theme.colors.outlineVariant,
  },
  muted: {
    backgroundColor: theme.colors.surface,
    color: theme.colors.textMuted,
    borderColor: theme.colors.border,
  },
  primary: {
    backgroundColor: theme.colors.primaryContainer,
    color: theme.colors.primaryDim,
    borderColor: theme.colors.primaryContainer,
  },
  success: {
    backgroundColor: theme.colors.successContainer,
    color: theme.colors.successText,
    borderColor: theme.colors.successContainer,
  },
  warning: {
    backgroundColor: theme.colors.warningSurface,
    color: theme.colors.warningStrongText,
    borderColor: theme.colors.warningContainer,
  },
} as const;

export function StatusChip({ label, tone = 'default' }: StatusChipProps) {
  const chipTone = toneStyles[tone];

  return (
    <View style={[styles.chip, { backgroundColor: chipTone.backgroundColor, borderColor: chipTone.borderColor }]}>
      <Text style={[styles.label, { color: chipTone.color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: theme.radius.pill,
    justifyContent: 'center',
    minHeight: 32,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
    lineHeight: 14,
  },
});
