import Constants from 'expo-constants';
import { router } from 'expo-router';
import { ChevronRight, FlaskConical, Info, KeyRound, Landmark, type LucideIcon } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Notice } from '../../components/Notice';
import { IS_TEST_MINT } from '../../config';
import { walletService } from '../../core/cashu/wallet-service';
import { colors, fonts, radius, space, type } from '../../theme';

function Row({
  icon: Icon,
  title,
  value,
  onPress,
  last,
}: {
  icon: LucideIcon;
  title: string;
  value?: string;
  onPress?: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, !last && styles.divider, pressed && { backgroundColor: colors.sunk }]}
      accessibilityRole={onPress ? 'button' : undefined}
    >
      <Icon size={20} color={colors.ink2} strokeWidth={1.8} />
      <Text style={styles.rowTitle}>{title}</Text>
      {value ? (
        <Text style={styles.rowValue} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {onPress ? <ChevronRight size={18} color={colors.muted} /> : null}
    </Pressable>
  );
}

export default function Settings() {
  return (
    <SafeAreaView style={styles.fill} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Settings</Text>

        <Text style={styles.section}>Security</Text>
        <View style={styles.group}>
          <Row icon={KeyRound} title="Recovery phrase" onPress={() => router.push('/backup')} last />
        </View>

        <Text style={styles.section}>Gift provider</Text>
        <View style={styles.group}>
          <Row icon={Landmark} title="Mint" value={walletService.getMintUrl().replace(/^https?:\/\//, '')} last />
        </View>
        <Notice tone={IS_TEST_MINT ? 'warning' : 'info'} title={IS_TEST_MINT ? 'Test mode' : 'About mints'}>
          {IS_TEST_MINT
            ? 'You are using a test mint. Its sats have no real value — perfect for trying NutDrop.'
            : 'Your sats are ecash issued by this mint. Only use mints you trust.'}
        </Notice>

        {__DEV__ ? (
          <>
            <Text style={styles.section}>Developer</Text>
            <View style={styles.group}>
              <Row
                icon={FlaskConical}
                title="Cashu integration check"
                onPress={() => router.push('/dev/cashu-check')}
                last
              />
            </View>
          </>
        ) : null}

        <Text style={styles.section}>About</Text>
        <View style={styles.group}>
          <Row icon={Info} title="Version" value={Constants.expoConfig?.version ?? '—'} last />
        </View>
        <Text style={styles.footer}>Built on Cashu ecash. Give money a little more meaning.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  content: { padding: space.lg, gap: space.sm, width: '100%', maxWidth: 520, alignSelf: 'center' },
  title: { ...type.title, fontSize: 40, lineHeight: 46, marginBottom: space.sm },
  section: { ...type.overline, marginTop: space.lg, marginBottom: 2 },
  group: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.md, paddingVertical: 15, gap: space.md },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  rowTitle: { fontFamily: fonts.sansSemibold, fontSize: 15.5, color: colors.ink, flex: 1 },
  rowValue: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink2, maxWidth: '55%' },
  footer: { ...type.caption, textAlign: 'center', marginTop: space.xl },
});
