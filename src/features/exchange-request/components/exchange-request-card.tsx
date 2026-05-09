import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ExchangeRequestBase } from '@/entities/exchange-request/model/exchange-request';
import { Card } from '@/shared/ui/card';
import { ExchangeRequestMetaBlock } from './exchange-request-meta-block';

interface ExchangeRequestCardProps {
  accessory?: ReactNode;
  footer?: ReactNode;
  request: ExchangeRequestBase;
  variant?: 'default' | 'hero';
}

export function ExchangeRequestCard({
  accessory,
  footer,
  request,
  variant = 'default',
}: ExchangeRequestCardProps) {
  return (
    <Card style={styles.card}>
      <View style={accessory ? styles.contentWithAccessory : null}>
        <ExchangeRequestMetaBlock request={request} titleLines={variant === 'hero' ? 4 : 3} variant={variant === 'hero' ? 'hero' : 'default'} />
      </View>
      {accessory ? <View style={styles.accessory}>{accessory}</View> : null}
      {footer}
    </Card>
  );
}

const styles = StyleSheet.create({
  accessory: {
    position: 'absolute',
    right: 12,
    top: 12,
  },
  card: {
    position: 'relative',
  },
  contentWithAccessory: {
    paddingRight: 44,
  },
});
