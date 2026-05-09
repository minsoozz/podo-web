import { Pressable, StyleSheet, View } from 'react-native';

import type { ExchangeRequestSummary } from '@/entities/exchange-request/model/exchange-request';
import { WishlistToggleButton } from '@/features/exchange-wishlist/components/wishlist-toggle-button';
import { Card } from '@/shared/ui/card';
import { ExchangeRequestMetaBlock } from './exchange-request-meta-block';

interface ExchangeRequestListCardProps {
  actionLabel: string;
  loading?: boolean;
  onPressDetail: () => void;
  onToggleWishlist: () => void;
  request: ExchangeRequestSummary;
  wishlisted: boolean;
}

export function ExchangeRequestListCard({
  actionLabel,
  loading,
  onPressDetail,
  onToggleWishlist,
  request,
  wishlisted,
}: ExchangeRequestListCardProps) {
  return (
    <Card style={styles.card}>
      <Pressable onPress={onPressDetail} style={({ pressed }) => [styles.body, pressed ? styles.bodyPressed : null]}>
        <ExchangeRequestMetaBlock request={request} variant="list" />
      </Pressable>

      <View style={styles.wishlistAction}>
        <WishlistToggleButton
          active={wishlisted}
          compact
          count={request.wishlistCount}
          loading={loading}
          onPress={onToggleWishlist}
          title={actionLabel}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: 6,
    paddingRight: 42,
  },
  bodyPressed: {
    opacity: 0.92,
  },
  card: {
    position: 'relative',
    padding: 18,
  },
  wishlistAction: {
    position: 'absolute',
    right: 14,
    top: 14,
  },
});
