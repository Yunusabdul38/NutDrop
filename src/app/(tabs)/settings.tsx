import Constants from 'expo-constants';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Notice } from '../../components/Notice';
import { IS_TEST_MINT } from '../../config';
import { walletService } from '../../core/cashu/wallet-service';
import { colors, font, radius, space } from '../../theme';

function Row({ title, value, onPress }: { title: string; value?: ReactNode; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={styles.row} accessibilityRole={onPress ? 'button' : undefined}>
      <Text style={styles.rowTitle}>{title}</Text>
      {typeof value === 'string' ? (
        <Text style={styles.rowValue} numberOfLines={1}>
          {value}
        </Text>
      ) : (
        value
      )}
      {onPress ? <Text style={styles.chev}>›</Text> : null}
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
          <Row title="Recovery phrase" onPress={() => router.push('/backup')} />
        </View>

        <Text style={styles.section}>Gift provider (mint)</Text>
        <View style={styles.group}>
          <Row title="Mint" value={walletService.getMintUrl().replace(/^https?:\/\//, '')} />
        </View>
        <Notice tone={IS_TEST_MINT ? 'warning' : 'info'} title={IS_TEST_MINT ? 'Test mint' : 'About mints'}>
          {IS_TEST_MINT
            ? 'You are using a test mint. Its sats are not real money — perfect for trying NutDrop.'
            : 'Your sats are ecash issued by this mint. The mint operator must honour them, so only use mints you trust.'}
        </Notice>

        {__DEV__ ? (
          <>
            <Text style={styles.section}>Developer</Text>
            <View style={styles.group}>
              <Row title="Cashu integration check" onPress={() => router.push('/dev/cashu-check')} />
            </View>
          </>
        ) : null}

        <Text style={styles.section}>About</Text>
        <View style={styles.group}>
          <Row title="Version" value={Constants.expoConfig?.version ?? '—'} />
          <Row title="Built on" value="Cashu ecash · Coco" />
        </View>
        <Text style={styles.footer}>NutDrop — Give money a little more meaning.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.cream },
  content: { padding: space.lg, gap: space.sm, width: '100%', maxWidth: 520, alignSelf: 'center' },
  title: { ...font.title, color: colors.ink, marginBottom: space.md },
  section: { ...font.small, color: colors.inkMuted, textTransform: 'uppercase', letterSpacing: 1, marginTop: space.md },
  group: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: space.md,
    gap: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  rowTitle: { ...font.body, color: colors.ink, flex: 1 },
  rowValue: { ...font.small, color: colors.inkSoft, maxWidth: '60%' },
  chev: { fontSize: 22, color: colors.inkMuted },
  footer: { ...font.small, color: colors.inkMuted, textAlign: 'center', marginTop: space.xl },
});
