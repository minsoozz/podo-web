import type { StyleProp, TextStyle } from 'react-native';
import { StyleSheet, Text } from 'react-native';

import { theme } from '@/shared/config/theme';

interface LoadingStateProps {
  message: string;
  style?: StyleProp<TextStyle>;
}

export function LoadingState({ message, style }: LoadingStateProps) {
  return <Text style={[styles.message, style]}>{message}</Text>;
}

const styles = StyleSheet.create({
  message: {
    color: theme.colors.textMuted,
    fontSize: 13,
  },
});
