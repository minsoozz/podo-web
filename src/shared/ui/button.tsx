import type { ReactNode } from 'react';
import type { AccessibilityState, StyleProp, ViewStyle } from 'react-native';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '@/shared/config/theme';

type ButtonVariant = 'primary' | 'secondary' | 'tertiary';

interface ButtonProps {
  disabled?: boolean;
  icon?: ReactNode;
  loading?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  text: string;
  variant?: ButtonVariant;
}

export function Button({
  disabled,
  icon,
  loading,
  onPress,
  style,
  text,
  variant = 'primary',
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const accessibilityState: AccessibilityState = {
    busy: loading || undefined,
    disabled: isDisabled || undefined,
  };

  return (
    <Pressable
      accessibilityLabel={text}
      accessibilityRole="button"
      accessibilityState={accessibilityState}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        variant === 'primary' ? styles.primary : null,
        variant === 'secondary' ? styles.secondary : null,
        variant === 'tertiary' ? styles.tertiary : null,
        pressed && !isDisabled ? styles.pressed : null,
        isDisabled ? styles.disabled : null,
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={variant === 'primary' ? theme.colors.white : theme.colors.primaryDim} /> : null}
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <Text
        style={[
          styles.text,
          variant === 'primary' ? styles.primaryText : null,
          variant === 'secondary' ? styles.secondaryText : null,
          variant === 'tertiary' ? styles.tertiaryText : null,
        ]}
      >
        {text}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: theme.radius.md,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: 46,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  disabled: {
    opacity: 0.52,
  },
  icon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.94,
    transform: [{ scale: 0.985 }],
  },
  primary: {
    backgroundColor: theme.colors.text,
    borderColor: theme.colors.text,
  },
  primaryText: {
    color: theme.colors.white,
  },
  secondary: {
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.shellBorder,
  },
  secondaryText: {
    color: theme.colors.text,
  },
  tertiary: {
    backgroundColor: theme.colors.surfaceLow,
    borderColor: theme.colors.border,
  },
  tertiaryText: {
    color: theme.colors.textMuted,
  },
  text: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.2,
    lineHeight: 19,
  },
});
