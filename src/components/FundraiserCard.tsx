import { useState } from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import type { GiftTheme } from '../types/gift';
import { formatSats } from '../utils/amount';
import { fonts, giftThemes, radius, shadow, space } from '../theme';
import { GiftArt } from './GiftArt';

interface Props {
  theme: GiftTheme;
  title: string;
  raised: number;
  goal: number | null;
  style?: ViewStyle;
}

const BASE_W = 330;

/** A fundraiser as a card: the cause, what's raised, and progress to the goal. */
export function FundraiserCard({ theme, title, raised, goal, style }: Props) {
  const t = giftThemes[theme];
  const [w, setW] = useState(0);
  const k = w ? Math.min(1.25, Math.max(0.3, w / BASE_W)) : 1;
  const pct = goal ? Math.min(1, raised / goal) : null;

  return (
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={[styles.card, { backgroundColor: t.background, padding: space.lg * k }, style]}
      accessible
      accessibilityLabel={`Fundraiser: ${title}. ${formatSats(raised)} sats raised${goal ? ` of ${formatSats(goal)}` : ''}.`}
    >
      <View style={StyleSheet.absoluteFill}>
        <GiftArt theme={theme} width="100%" height="100%" />
      </View>
      {w ? (
        <>
          <View>
            <Text style={[styles.mark, { color: t.ink, fontSize: 20 * k }]}>NutDrop</Text>
            <Text style={[styles.kind, { color: t.ink, fontSize: Math.max(6, 10 * k), letterSpacing: 1.6 * k }]}>
              Fundraiser
            </Text>
          </View>
          <View style={styles.bottom}>
            <Text style={[styles.title, { color: t.ink, fontSize: 24 * k, lineHeight: 28 * k }]} numberOfLines={2}>
              {title}
            </Text>
            <Text style={[styles.raised, { color: t.ink, fontSize: 13.5 * k, marginTop: 6 * k }]}>
              {formatSats(raised)} sats raised{goal ? ` of ${formatSats(goal)}` : ''}
            </Text>
            {pct !== null ? (
              <View style={[styles.track, { marginTop: 8 * k, height: Math.max(3, 6 * k) }]}>
                <View style={[styles.fill, { width: `${Math.max(2, pct * 100)}%`, backgroundColor: t.ink }]} />
              </View>
            ) : null}
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    aspectRatio: 1.586,
    borderRadius: radius.lg,
    overflow: 'hidden',
    justifyContent: 'space-between',
    ...shadow.card,
  },
  mark: { fontFamily: fonts.serif },
  kind: { fontFamily: fonts.sansBold, textTransform: 'uppercase', opacity: 0.85, marginTop: 2 },
  bottom: { maxWidth: '72%' },
  title: { fontFamily: fonts.serif },
  raised: { fontFamily: fonts.sansSemibold, opacity: 0.92 },
  track: { borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.28)', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 999 },
});
