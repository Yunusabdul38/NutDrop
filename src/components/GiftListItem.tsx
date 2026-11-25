import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Gift } from '../types/gift';
import { formatSats } from '../utils/amount';
import { colors, fonts, space } from '../theme';
import { GiftThumb } from './GiftCard';
import { GiftStatusBadge } from './GiftStatusBadge';

function shortDate(ts: number) {
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** Ledger-style row: card thumbnail, who, status, amount. */
export function GiftListItem({ gift, onPress, last }: { gift: Gift; onPress?: () => void; last?: boolean }) {
  const sent = gift.direction === 'sent';
  const who = sent
    ? gift.recipientName || 'Someone special'
    : gift.senderName
      ? `From ${gift.senderName}`
      : 'Gift received';
  const voided = gift.status === 'reclaimed' || gift.status === 'failed';
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [styles.row, !last && styles.divider, pressed && { opacity: 0.6 }]}
    >
      <GiftThumb theme={gift.theme} />
      <View style={styles.middle}>
        <Text style={styles.who} numberOfLines={1}>
          {who}
        </Text>
        <GiftStatusBadge gift={gift} />
      </View>
      <View style={styles.right}>
        {voided ? (
          <Text style={[styles.amount, styles.void]}>{formatSats(gift.amount)}</Text>
        ) : (
          <Text style={[styles.amount, !sent && { color: colors.positive }]}>
            {sent ? '−' : '+'}
            {formatSats(gift.amount)}
          </Text>
        )}
        <Text style={styles.meta}>{shortDate(gift.createdAt)}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 14 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  middle: { flex: 1, gap: 4 },
  who: { fontFamily: fonts.sansSemibold, fontSize: 15.5, color: colors.ink },
  right: { alignItems: 'flex-end', gap: 2 },
  meta: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },
  amount: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink },
  void: { color: colors.muted, textDecorationLine: 'line-through' },
});
