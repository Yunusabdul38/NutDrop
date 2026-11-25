import { StyleSheet, Text, View } from 'react-native';
import { colors, space, type } from '../theme';

/** "Step 2 of 4" with a thin progress rule. */
export function StepHeader({ step, total = 6, title }: { step: number; total?: number; title: string }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.track}>
        {Array.from({ length: total }, (_, i) => (
          <View key={i} style={[styles.seg, i < step && styles.segOn]} />
        ))}
      </View>
      <Text style={type.overline}>
        Step {step} of {total}
      </Text>
      <Text style={styles.title}>{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm, marginBottom: space.lg },
  track: { flexDirection: 'row', gap: 4, marginBottom: space.sm },
  seg: { flex: 1, height: 3, borderRadius: 2, backgroundColor: colors.line },
  segOn: { backgroundColor: colors.ink },
  title: { ...type.title },
});
