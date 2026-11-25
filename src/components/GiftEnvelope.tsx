import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import type { GiftTheme } from '../types/gift';
import { colors, fonts, giftThemes, radius, space } from '../theme';
import { GiftArt } from './GiftArt';

interface Props {
  theme: GiftTheme;
  onOpened: () => void;
  /** DEV-ONLY: open automatically after this many ms (lets the UI tour capture the animation). */
  autoOpenAfterMs?: number;
  /** DEV-ONLY: stretch the opening animation by this factor. */
  slowMotion?: number;
}

const PAPER = '#EFE5D3';
const PAPER_SHADE = '#E5D7BF';
const SEAM = '#D6C6AA';

/**
 * A sealed envelope. Tap the wax seal: it pops, the flap folds open to reveal
 * the liner, and the card slides out. ~1.1s, with haptics on each beat.
 * Reduce Motion: a short cross-fade instead.
 */
export function GiftEnvelope({ theme, onOpened, autoOpenAfterMs, slowMotion }: Props) {
  const t = giftThemes[theme];
  const reduceMotion = useReducedMotion();
  const { width: screenW } = useWindowDimensions();
  const w = Math.min(screenW - space.lg * 2, 340);
  const h = Math.round(w * 0.66);
  const cardW = w * 0.86;
  const cardH = cardW / 1.586;

  const float = useSharedValue(0);
  const seal = useSharedValue(1);
  const flapClosed = useSharedValue(1);
  const flapOpen = useSharedValue(0);
  const cardRise = useSharedValue(0);
  const fade = useSharedValue(1);
  const opened = useSharedValue(false);

  useEffect(() => {
    if (reduceMotion) return;
    float.set(
      withRepeat(withSequence(withTiming(-4, { duration: 1400 }), withTiming(0, { duration: 1400 })), -1, true),
    );
  }, [reduceMotion, float]);

  const tick = (style: Haptics.ImpactFeedbackStyle) => {
    if (Platform.OS !== 'web') Haptics.impactAsync(style).catch(() => {});
  };

  const open = () => {
    if (opened.get()) return;
    opened.set(true);
    tick(Haptics.ImpactFeedbackStyle.Medium);
    if (reduceMotion) {
      fade.set(withTiming(0, { duration: 220 }, () => scheduleOnRN(onOpened)));
      return;
    }
    const k = __DEV__ && slowMotion ? slowMotion : 1; // dev-only slow motion for screenshot review
    float.set(withTiming(0, { duration: 150 * k }));
    seal.set(withSequence(withTiming(1.18, { duration: 110 * k }), withTiming(0, { duration: 160 * k })));
    flapClosed.set(withDelay(200 * k, withTiming(0, { duration: 220 * k, easing: Easing.in(Easing.quad) })));
    flapOpen.set(
      withDelay(
        420 * k,
        withTiming(1, { duration: 240 * k, easing: Easing.out(Easing.quad) }, (done) => {
          if (done) scheduleOnRN(tick, Haptics.ImpactFeedbackStyle.Light);
        }),
      ),
    );
    const finish = (done?: boolean) => {
      'worklet';
      if (done) scheduleOnRN(onOpened);
    };
    cardRise.set(
      withDelay(
        600 * k,
        k === 1
          ? withSpring(1, { damping: 14, stiffness: 120 }, finish)
          : withTiming(1, { duration: 600 * k, easing: Easing.out(Easing.cubic) }, finish),
      ),
    );
  };

  useEffect(() => {
    if (!__DEV__ || autoOpenAfterMs == null) return;
    const t = setTimeout(open, autoOpenAfterMs);
    return () => clearTimeout(t);
    // open is stable for this purpose; run once per request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenAfterMs]);

  const hintStyle = useAnimatedStyle(() => ({ opacity: seal.get() >= 1 ? 1 : 0 }));
  const wrapStyle = useAnimatedStyle(() => ({ opacity: fade.get(), transform: [{ translateY: float.get() }] }));
  const sealStyle = useAnimatedStyle(() => ({
    opacity: seal.get() > 0.05 ? 1 : 0,
    transform: [{ scale: seal.get() }],
  }));
  const flapClosedStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: flapClosed.get() }] }));
  const flapOpenStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: flapOpen.get() }] }));
  const cardStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -cardRise.get() * h * 0.78 }] }));

  return (
    <Pressable onPress={open} accessibilityRole="button" accessibilityLabel="Open your gift" style={styles.wrap}>
      <Animated.View style={[{ width: w, height: h + h * 0.6 }, wrapStyle]}>
        {/* Spacer area above the envelope where the open flap and card rise into */}
        <View style={{ height: h * 0.6 }} />
        <View style={{ width: w, height: h }}>
          {/* Open flap, behind everything, pointing up */}
          <Animated.View style={[styles.abs, { top: -h * 0.6, transformOrigin: 'bottom' }, flapOpenStyle]}>
            <Svg width={w} height={h * 0.6}>
              <Path d={`M0 ${h * 0.6} L${w / 2} 0 L${w} ${h * 0.6} Z`} fill={PAPER_SHADE} />
            </Svg>
          </Animated.View>
          {/* Back of the envelope with the liner */}
          <View style={[styles.abs, styles.back, { width: w, height: h, backgroundColor: t.accent2 }]} />
          {/* The card inside */}
          <Animated.View
            style={[
              styles.abs,
              styles.card,
              { left: (w - cardW) / 2, top: h * 0.1, width: cardW, height: cardH, backgroundColor: t.background },
              cardStyle,
            ]}
          >
            <View style={StyleSheet.absoluteFill}>
              <GiftArt theme={theme} width="100%" height="100%" />
            </View>
            <Text style={[styles.cardMark, { color: t.ink }]}>NutDrop</Text>
          </Animated.View>
          {/* Front pocket */}
          <Svg width={w} height={h} style={styles.abs}>
            <Path d={`M0 0 L${w / 2} ${h * 0.62} L${w} 0 L${w} ${h} L0 ${h} Z`} fill={PAPER} />
            <Path d={`M0 ${h} L${w / 2} ${h * 0.56} L${w} ${h}`} stroke={SEAM} strokeWidth={1} fill="none" />
          </Svg>
          {/* Closed flap */}
          <Animated.View style={[styles.abs, { transformOrigin: 'top' }, flapClosedStyle]}>
            <Svg width={w} height={h * 0.62}>
              <Path d={`M0 0 L${w / 2} ${h * 0.62} L${w} 0 Z`} fill={PAPER_SHADE} />
              <Path d={`M0 0 L${w / 2} ${h * 0.62} L${w} 0`} stroke={SEAM} strokeWidth={1} fill="none" />
            </Svg>
          </Animated.View>
          {/* Wax seal */}
          <Animated.View
            style={[
              styles.seal,
              { left: w / 2 - 28, top: h * 0.62 - 28, backgroundColor: t.background, borderColor: t.accent },
              sealStyle,
            ]}
          >
            <Text style={[styles.sealMark, { color: t.ink }]}>N</Text>
          </Animated.View>
        </View>
      </Animated.View>
      <Animated.Text style={[styles.hint, hintStyle]}>Tap the seal to open</Animated.Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  abs: { position: 'absolute', left: 0, top: 0 },
  back: { borderRadius: 6 },
  card: { borderRadius: radius.sm, overflow: 'hidden', padding: space.md },
  cardMark: { fontFamily: fonts.serif, fontSize: 18 },
  seal: {
    position: 'absolute',
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2A1E0E',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  sealMark: { fontFamily: fonts.serif, fontSize: 28, marginTop: -2 },
  hint: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted, marginTop: space.lg, letterSpacing: 0.2 },
});
