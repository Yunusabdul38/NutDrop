import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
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
import { scheduleOnRN } from 'react-native-worklets';
import type { GiftTheme } from '../types/gift';
import { font, giftThemes, radius, shadow, space } from '../theme';

interface Props {
  theme: GiftTheme;
  onOpened: () => void;
}

/**
 * Closed gift box. Wiggles gently to invite a tap, then the lid pops off and
 * the box fades so the gift card can take its place. Total ~650ms. With
 * reduced motion enabled it simply fades.
 */
export function GiftEnvelope({ theme, onOpened }: Props) {
  const t = giftThemes[theme];
  const reduceMotion = useReducedMotion();
  const wiggle = useSharedValue(0);
  const lid = useSharedValue(0);
  const box = useSharedValue(1);
  const opened = useSharedValue(false);

  useEffect(() => {
    if (reduceMotion) return;
    wiggle.set(
      withRepeat(
        withSequence(
          withDelay(1200, withTiming(-4, { duration: 90 })),
          withTiming(4, { duration: 90 }),
          withTiming(-3, { duration: 90 }),
          withTiming(0, { duration: 90 }),
        ),
        -1,
      ),
    );
  }, [reduceMotion, wiggle]);

  const open = () => {
    if (opened.get()) return;
    opened.set(true);
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    wiggle.set(0);
    if (reduceMotion) {
      box.set(withTiming(0, { duration: 200 }, () => scheduleOnRN(onOpened)));
      return;
    }
    lid.set(withSpring(1, { damping: 9, stiffness: 120 }));
    box.set(
      withDelay(
        350,
        withTiming(0, { duration: 300, easing: Easing.out(Easing.quad) }, (done) => {
          if (done) scheduleOnRN(onOpened);
        }),
      ),
    );
  };

  const boxStyle = useAnimatedStyle(() => ({
    opacity: box.get(),
    transform: [{ rotate: `${wiggle.get()}deg` }, { scale: 0.85 + box.get() * 0.15 }],
  }));
  const lidStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -lid.get() * 70 }, { rotate: `${-lid.get() * 18}deg` }],
  }));

  return (
    <Pressable onPress={open} accessibilityRole="button" accessibilityLabel="Open your gift" style={styles.wrap}>
      <Animated.View style={[styles.stage, boxStyle]}>
        <Animated.View style={[styles.lid, { backgroundColor: t.accent }, lidStyle]}>
          <View style={[styles.lidRibbon, { backgroundColor: t.ribbon }]} />
          <Text style={styles.bow}>🎀</Text>
        </Animated.View>
        <View style={[styles.box, { backgroundColor: t.accent }]}>
          <View style={[styles.boxRibbon, { backgroundColor: t.ribbon }]} />
        </View>
      </Animated.View>
      <Text style={styles.hint}>Tap to open</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Top padding leaves room for the bow, which sits 38pt above the lid.
  wrap: { alignItems: 'center', paddingTop: space.xxl, paddingBottom: space.lg },
  stage: { alignItems: 'center' },
  lid: {
    width: 210,
    height: 52,
    borderRadius: radius.sm,
    zIndex: 2,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.card,
  },
  lidRibbon: { position: 'absolute', width: 34, top: 0, bottom: 0 },
  bow: { position: 'absolute', top: -38, fontSize: 52 },
  box: { width: 180, height: 150, marginTop: -4, borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md, alignItems: 'center', ...shadow.card },
  boxRibbon: { width: 34, height: '100%' },
  hint: { ...font.label, marginTop: space.lg, opacity: 0.6 },
});
