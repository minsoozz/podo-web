import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text } from 'react-native';

import { theme } from '@/shared/config/theme';

interface WishlistToggleButtonProps {
  active: boolean;
  compact?: boolean;
  count?: number;
  loading?: boolean;
  onPress: () => void;
  title: string;
}

export function WishlistToggleButton({ active, compact, count, loading, onPress, title }: WishlistToggleButtonProps) {
  return (
    <Pressable
      accessibilityLabel={title}
      accessibilityRole="button"
      accessibilityState={{ busy: loading || undefined, selected: active }}
      disabled={loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        active && styles.buttonActive,
        pressed ? styles.buttonPressed : null,
      ]}
    >
      <Ionicons
        color={active ? theme.colors.primaryDim : theme.colors.text}
        name={active ? 'heart' : 'heart-outline'}
        size={compact ? 20 : 22}
      />
      {typeof count === 'number' ? <Text style={[styles.count, active ? styles.countActive : null]}>{count}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    backgroundColor: 'transparent',
    borderRadius: theme.radius.md,
    flexDirection: 'row',
    gap: 3,
    height: 44,
    justifyContent: 'center',
    minWidth: 44,
    paddingHorizontal: 4,
  },
  buttonCompact: {
    height: 36,
    minWidth: 36,
  },
  buttonActive: {
    backgroundColor: 'transparent',
  },
  buttonPressed: {
    opacity: 0.7,
  },
  count: {
    color: theme.colors.textSoft,
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 14,
  },
  countActive: {
    color: theme.colors.primaryDim,
  },
});
