import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '@/shared/config/theme';

interface ScreenHeaderProps {
  actionLabel?: string;
  onPressAction?: () => void;
  onPressBack?: () => void;
  subtitle?: string;
  title?: string;
}

export function ScreenHeader({ actionLabel, onPressAction, onPressBack, subtitle, title }: ScreenHeaderProps) {
  return (
    <View style={styles.container} testID="screen-header">
      <View style={styles.topRow}>
        {onPressBack ? (
          <Pressable onPress={onPressBack} style={styles.iconButton} testID="screen-back-button">
            <Ionicons color={theme.colors.text} name="chevron-back" size={15} />
          </Pressable>
        ) : (
          <View style={styles.iconSpace} />
        )}
        {actionLabel ? (
          <Pressable onPress={onPressAction} style={styles.actionButton}>
            <Text style={styles.actionText}>{actionLabel}</Text>
          </Pressable>
      ) : (
          <View style={styles.iconSpace} />
        )}
      </View>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  actionButton: {
    minHeight: 44,
    justifyContent: 'center',
  },
  actionText: {
    color: theme.colors.primaryDim,
    fontSize: 13,
    fontWeight: '600',
  },
  container: {
    gap: 4,
    minHeight: 38,
  },
  iconButton: {
    alignItems: 'center',
    backgroundColor: 'transparent',
    borderRadius: theme.radius.sm,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  iconSpace: {
    width: 32,
  },
  subtitle: {
    color: theme.colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  title: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.4,
    lineHeight: 23,
  },
  topRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
