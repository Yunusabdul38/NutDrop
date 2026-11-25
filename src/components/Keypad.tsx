import * as Haptics from 'expo-haptics';
import { Delete } from 'lucide-react-native';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'] as const;

/** In-app numeric keypad: no system keyboard, identical on iOS, Android and web. */
export function Keypad({ onKey }: { onKey: (key: string) => void }) {
  return (
    <View style={styles.grid}>
      {KEYS.map((k, i) =>
        k === '' ? (
          <View key={i} style={styles.key} />
        ) : (
          <Pressable
            key={i}
            onPress={() => {
              if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
              onKey(k);
            }}
            onLongPress={k === 'del' ? () => onKey('clear') : undefined}
            accessibilityRole="button"
            accessibilityLabel={k === 'del' ? 'Delete' : k}
            style={({ pressed }) => [styles.key, pressed && styles.pressed]}
          >
            {k === 'del' ? (
              <Delete size={24} color={colors.ink} strokeWidth={1.8} />
            ) : (
              <Text style={styles.digit}>{k}</Text>
            )}
          </Pressable>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  key: { width: '33.333%', height: 62, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  pressed: { backgroundColor: colors.sunk },
  digit: { fontFamily: fonts.sansSemibold, fontSize: 26, color: colors.ink },
});
