import { StyleSheet, Text, View } from 'react-native';
import type { GiftPresentation } from '../types/gift';
import { formatSats } from '../utils/amount';
import { font, giftThemes, radius, shadow, space } from '../theme';

interface Props extends GiftPresentation {
  amount: number;
  compact?: boolean;
}

/** Deterministic confetti positions so the card looks the same every render. */
const DOTS = [
  { top: 14, left: 22, size: 10 },
  { top: 40, right: 30, size: 14 },
  { top: 90, left: 12, size: 6 },
  { bottom: 60, right: 16, size: 8 },
  { bottom: 22, left: 40, size: 12 },
  { top: 18, right: 90, size: 6 },
  { bottom: 30, right: 80, size: 6 },
];

/** The gift as the recipient sees it. Used in preview, success and claim screens. */
export function GiftCard({ theme, amount, senderName, recipientName, message, compact }: Props) {
  const t = giftThemes[theme];
  return (
    <View
      style={[styles.card, { backgroundColor: t.background }, compact && styles.compact]}
      accessible
      accessibilityLabel={`${t.label} gift${recipientName ? ` for ${recipientName}` : ''}: ${formatSats(amount)} sats${
        senderName ? ` from ${senderName}` : ''
      }. ${message ?? ''}`}
    >
      {DOTS.map((d, i) => (
        <View
          key={i}
          style={[
            styles.dot,
            { ...d, width: d.size, height: d.size, backgroundColor: t.confetti[i % t.confetti.length] },
          ]}
        />
      ))}
      <View style={[styles.ribbon, { backgroundColor: t.ribbon }]} />
      <Text style={styles.emoji}>{t.emoji}</Text>
      <Text style={[styles.kicker, { color: t.accent }]}>
        {recipientName ? `A GIFT FOR ${recipientName.toUpperCase()}` : 'A GIFT FOR YOU'}
      </Text>
      <Text style={[styles.amount, { color: t.ink }]} adjustsFontSizeToFit numberOfLines={1}>
        {formatSats(amount)}
        <Text style={styles.unit}> sats</Text>
      </Text>
      {message ? <Text style={[styles.message, { color: t.ink }]}>“{message}”</Text> : null}
      {senderName ? <Text style={[styles.from, { color: t.accent }]}>From {senderName}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    paddingHorizontal: space.lg,
    paddingTop: space.xl + space.sm,
    paddingBottom: space.xl,
    alignItems: 'center',
    overflow: 'hidden',
    // Visible edge even when the page uses the same theme colour (claim screen).
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.75)',
    ...shadow.card,
  },
  compact: { paddingTop: space.lg, paddingBottom: space.lg },
  // Ribbon runs down the left edge so it never sits under the amount or message.
  ribbon: { position: 'absolute', top: 0, bottom: 0, left: 22, width: 14, opacity: 0.45 },
  dot: { position: 'absolute', borderRadius: 999, opacity: 0.8 },
  emoji: { fontSize: 56, marginBottom: space.sm },
  kicker: { ...font.small, fontWeight: '800', letterSpacing: 1.5, marginBottom: space.sm, textAlign: 'center' },
  amount: { ...font.display, textAlign: 'center' },
  unit: { fontSize: 20, fontWeight: '700' },
  message: { ...font.body, fontSize: 18, lineHeight: 26, textAlign: 'center', marginTop: space.md, fontStyle: 'italic' },
  from: { ...font.label, marginTop: space.md },
});
