import { StyleSheet, Text, View } from 'react-native';
import { colors, font, radius, space } from '../theme';

type Tone = 'info' | 'warning' | 'danger' | 'success';

const tones: Record<Tone, { bg: string; fg: string; icon: string }> = {
  info: { bg: colors.creamDeep, fg: colors.inkSoft, icon: 'ℹ️' },
  warning: { bg: colors.warningBg, fg: colors.warning, icon: '⚠️' },
  danger: { bg: colors.dangerBg, fg: colors.danger, icon: '⛔️' },
  success: { bg: colors.successBg, fg: colors.success, icon: '✅' },
};

export function Notice({ tone = 'info', title, children }: { tone?: Tone; title?: string; children?: string }) {
  const t = tones[tone];
  return (
    <View style={[styles.box, { backgroundColor: t.bg }]} accessibilityRole={tone === 'danger' ? 'alert' : undefined}>
      <Text style={styles.icon}>{t.icon}</Text>
      <View style={styles.body}>
        {title ? <Text style={[styles.title, { color: t.fg }]}>{title}</Text> : null}
        {children ? <Text style={styles.text}>{children}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', gap: space.sm, padding: space.md, borderRadius: radius.md },
  icon: { fontSize: 16, marginTop: 1 },
  body: { flex: 1, gap: 2 },
  title: { ...font.label },
  text: { ...font.small, color: colors.inkSoft, lineHeight: 19 },
});
