import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Gift } from '../types/gift';
import { formatSats } from '../utils/amount';
import { colors, font, giftThemes, radius, space } from '../theme';
import { GiftStatusBadge } from './GiftStatusBadge';

export function GiftListItem({ gift, onPress }: { gift: Gift; onPress?: () => void }) {
  const t = giftThemes[gift.theme];
  const sent = gift.direction === 'sent';
  const who = sent ? gift.recipientName || 'Someone special' : gift.senderName ? `From ${gift.senderName}` : 'Received gift';
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
    >
      <View style={[styles.icon, { backgroundColor: t.background }]}>
        <Text style={styles.emoji}>{t.emoji}</Text>
      </View>
      <View style={styles.middle}>
        <Text style={styles.who} numberOfLines={1}>
          {who}
        </Text>
        <Text style={styles.meta}>
          {t.label} gift · {new Date(gift.createdAt).toLocaleDateString()}
        </Text>
        <GiftStatusBadge gift={gift} />
      </View>
      {/* Taken-back or failed gifts never moved money: no sign, struck through. */}
      {gift.status === 'reclaimed' || gift.status === 'failed' ? (
        <Text style={[styles.amount, styles.void]}>{formatSats(gift.amount)}</Text>
      ) : (
        <Text style={[styles.amount, { color: sent ? colors.ink : colors.success }]}>
          {sent ? '−' : '+'}
          {formatSats(gift.amount)}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: space.md,
  },
  icon: { width: 52, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 26 },
  middle: { flex: 1, gap: 4 },
  who: { ...font.label, fontSize: 16, color: colors.ink },
  meta: { ...font.small, color: colors.inkMuted },
  amount: { ...font.label, fontSize: 16 },
  void: { color: colors.inkMuted, textDecorationLine: 'line-through' },
});
