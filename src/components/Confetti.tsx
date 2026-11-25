import { useEffect } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

interface Props {
  colors: string[];
  count?: number;
}

/** Deterministic 0..1 value per (index, salt): keeps render pure, layout stable. */
const rand = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

function Piece({ index, color, width, height }: { index: number; color: string; width: number; height: number }) {
  const progress = useSharedValue(0);
  const startX = rand(index, 1) * width;
  const drift = (rand(index, 2) - 0.5) * 120;
  const spins = 1 + rand(index, 3) * 2.5;
  const size = 7 + rand(index, 4) * 7;
  const isStrip = rand(index, 5) > 0.5;
  const duration = 1600 + rand(index, 6) * 900;
  const delay = rand(index, 7) * 350;

  useEffect(() => {
    progress.set(withDelay(delay, withTiming(1, { duration, easing: Easing.out(Easing.quad) })));
  }, [progress, delay, duration]);

  const style = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: p < 0.85 ? 1 : (1 - p) / 0.15,
      transform: [
        { translateX: startX + drift * p },
        { translateY: -40 + p * (height * 0.85) },
        { rotate: `${p * spins * 360}deg` },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.piece,
        { backgroundColor: color, width: isStrip ? size * 0.5 : size, height: isStrip ? size * 1.6 : size },
        !isStrip && { borderRadius: size },
        style,
      ]}
    />
  );
}

/** One celebratory burst on mount. Renders nothing with Reduce Motion on. */
export function Confetti({ colors, count = 36 }: Props) {
  const reduceMotion = useReducedMotion();
  const { width, height } = useWindowDimensions();
  if (reduceMotion) return null;
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {Array.from({ length: count }, (_, i) => (
        <Piece key={i} index={i} color={colors[i % colors.length]} width={width} height={height} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute', top: 0, left: 0 },
});
