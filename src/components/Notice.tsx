import { CircleAlert, CircleCheck, Info, ShieldAlert, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, space } from '../theme';

type Tone = 'info' | 'warning' | 'danger' | 'success';

const tones: Record<Tone, { bg: string; fg: string; icon: LucideIcon }> = {
  info: { bg: colors.sunk, fg: colors.ink2, icon: Info },
  warning: { bg: colors.warnBg, fg: colors.warn, icon: ShieldAlert },
  danger: { bg: colors.dangerBg, fg: colors.danger, icon: CircleAlert },
  success: { bg: colors.positiveBg, fg: colors.positive, icon: CircleCheck },
};

export function Notice({ tone = 'info', title, children }: { tone?: Tone; title?: string; children?: string }) {
  const t = tones[tone];
  const Icon = t.icon;
  return (
    <View style={[styles.box, { backgroundColor: t.bg }]} accessibilityRole={tone === 'danger' ? 'alert' : undefined}>
      <Icon size={18} color={t.fg} strokeWidth={2} style={styles.icon} />
      <View style={styles.body}>
        {title ? <Text style={[styles.title, { color: t.fg }]}>{title}</Text> : null}
        {children ? <Text style={styles.text}>{children}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', gap: space.sm + 4, padding: space.md, borderRadius: radius.sm },
  icon: { marginTop: 1 },
  body: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.sansBold, fontSize: 14, lineHeight: 19 },
  text: { fontFamily: fonts.sansRegular, fontSize: 13.5, lineHeight: 19.5, color: colors.ink2 },
});
