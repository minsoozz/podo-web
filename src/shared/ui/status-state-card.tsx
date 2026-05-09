import type { PropsWithChildren, ReactNode } from 'react';
import type { StyleProp, TextStyle, ViewStyle } from 'react-native';
import { StyleSheet, Text, View } from 'react-native';

import { theme } from '@/shared/config/theme';
import { Card } from '@/shared/ui/card';

interface StatusStateCardProps extends PropsWithChildren {
  bodyStyle?: StyleProp<TextStyle>;
  description: string;
  footer?: ReactNode;
  style?: StyleProp<ViewStyle>;
  title: string;
  titleStyle?: StyleProp<TextStyle>;
  tone?: 'default' | 'error';
}

export function StatusStateCard({
  bodyStyle,
  children,
  description,
  footer,
  style,
  title,
  titleStyle,
  tone = 'default',
}: StatusStateCardProps) {
  return (
    <Card style={[styles.card, tone === 'error' ? styles.errorCard : null, style]} tone="soft">
      <Text style={[styles.title, titleStyle]}>{title}</Text>
      <Text style={[styles.description, tone === 'error' ? styles.errorDescription : null, bodyStyle]}>{description}</Text>
      {children}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
  },
  description: {
    color: theme.colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
  },
  errorCard: {
    backgroundColor: theme.colors.dangerSurface,
    borderColor: theme.colors.dangerBorder,
  },
  errorDescription: {
    color: theme.colors.dangerText,
  },
  footer: {
    gap: 12,
    marginTop: 8,
  },
  title: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 22,
  },
});
