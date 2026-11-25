import { useState } from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import type { GiftPresentation, GiftTheme } from '../types/gift';
import { formatSats } from '../utils/amount';
import { colors, fonts, giftThemes, radius, shadow, space } from '../theme';
import { GiftArt } from './GiftArt';

interface Props extends GiftPresentation {
  amount: number;
  /** Older call sites pass this; the card is a fixed ratio now. */
  compact?: boolean;
  /** Artwork only, no text (background cards in a stack). */
  bare?: boolean;
  style?: ViewStyle;
}

/** Design width the type scale is tuned for; the card scales its type to its real width. */
const BASE_W = 330;

/**
 * The gift as an object: a stationery-weight card with the design's artwork,
 * the recipient, and the amount set in serif. Typography scales with the
 * card's width so it reads the same as a hero, a mini card or a thumbnail.
 * Layout keeps all text on the left; artwork lives on the right.
 */
export function GiftCard({ theme, amount, recipientName, senderName, message, bare, style }: Props) {
  const t = giftThemes[theme];
  const [w, setW] = useState(0);
  const k = w ? Math.min(1.25, Math.max(0.3, w / BASE_W)) : 1;

  return (
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={[
        styles.card,
        { backgroundColor: t.background, padding: space.lg * k, borderRadius: radius.lg * Math.max(0.55, k) },
        style,
      ]}
      accessible={!bare}
      accessibilityLabel={`${t.label} gift${recipientName ? ` for ${recipientName}` : ''}: ${formatSats(amount)} sats${
        senderName ? ` from ${senderName}` : ''
      }${message ? `. ${message}` : ''}`}
    >
      <View style={StyleSheet.absoluteFill}>
        <GiftArt theme={theme} width="100%" height="100%" />
      </View>
      {bare || !w ? null : (
        <>
          <View>
            <Text style={[styles.wordmark, { color: t.ink, fontSize: 22 * k, lineHeight: 26 * k }]}>NutDrop</Text>
            <Text
              style={[
                styles.kind,
                { color: t.ink, fontSize: Math.max(6, 10 * k), letterSpacing: 1.6 * k, marginTop: 2 * k },
              ]}
            >
              {t.label}
            </Text>
          </View>
          <View style={styles.bottom}>
            <Text style={[styles.for, { color: t.ink, fontSize: 14 * k, marginBottom: 2 * k }]} numberOfLines={1}>
              {recipientName ? `For ${recipientName}` : 'A gift for you'}
            </Text>
            <View style={[styles.amountRow, { gap: 6 * k }]}>
              <Text style={[styles.amount, { color: t.ink, fontSize: 56 * k, lineHeight: 60 * k }]} numberOfLines={1}>
                {formatSats(amount)}
              </Text>
              <Text style={[styles.unit, { color: t.ink, fontSize: 16 * k }]}>sats</Text>
            </View>
          </View>
        </>
      )}
    </View>
  );
}

/** The handwritten-feeling message card that accompanies a gift. */
export function GiftNote({ message, senderName, style }: { message?: string; senderName?: string; style?: ViewStyle }) {
  if (!message && !senderName) return null;
  return (
    <View style={[styles.note, style]}>
      {message ? <Text style={styles.noteText}>{message}</Text> : null}
      {senderName ? <Text style={styles.sign}>— {senderName}</Text> : null}
    </View>
  );
}

/** Small card for list rows. */
export function GiftThumb({ theme, size = 52 }: { theme: GiftTheme; size?: number }) {
  const t = giftThemes[theme];
  return (
    <View style={[styles.thumb, { width: size, height: size * 0.66, backgroundColor: t.background }]}>
      <GiftArt theme={theme} width="100%" height="100%" />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    aspectRatio: 1.586,
    overflow: 'hidden',
    justifyContent: 'space-between',
    ...shadow.card,
  },
  wordmark: { fontFamily: fonts.serif, letterSpacing: -0.2 },
  kind: { fontFamily: fonts.sansBold, textTransform: 'uppercase', opacity: 0.8 },
  bottom: { maxWidth: '68%' },
  for: { fontFamily: fonts.sansSemibold, opacity: 0.9 },
  amountRow: { flexDirection: 'row', alignItems: 'baseline' },
  amount: { fontFamily: fonts.serif, letterSpacing: -1 },
  unit: { fontFamily: fonts.sansSemibold, opacity: 0.85 },
  note: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: space.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    ...shadow.soft,
  },
  noteText: { fontFamily: fonts.serifItalic, fontSize: 22, lineHeight: 29, color: colors.ink },
  sign: { fontFamily: fonts.sansSemibold, fontSize: 14, color: colors.ink2, marginTop: space.md },
  thumb: { borderRadius: 8, overflow: 'hidden' },
});
