import type { PropsWithChildren } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { theme } from '@/shared/config/theme';

interface CardProps extends PropsWithChildren {
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  tone?: 'default' | 'soft';
}

export function Card({ children, onPress, style, tone = 'default' }: CardProps) {
  const cardStyle = [styles.card, tone === 'soft' ? styles.soft : null, style];

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [cardStyle, pressed ? styles.pressed : null]}
      >
        {children}
      </Pressable>
    );
  }

  return <View style={cardStyle}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: theme.radius.lg,
    gap: 8,
    padding: 16,
  },
  pressed: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.primaryContainer,
  },
  soft: {
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
  },
});
