import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GiftListItem } from '../../components/GiftListItem';
import { Notice } from '../../components/Notice';
import { PrimaryButton } from '../../components/PrimaryButton';
import { useAppStore } from '../../state/app-store';
import { useDraftStore } from '../../state/draft-store';
import { colors, font, radius, shadow, space } from '../../theme';
import { formatSats } from '../../utils/amount';

export default function Home() {
  const { balance, gifts, refreshBalance, refreshGifts, backupAcknowledged } = useAppStore();
  const resetDraft = useDraftStore((s) => s.reset);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void refreshBalance();
      void refreshGifts();
    }, [refreshBalance, refreshGifts]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshBalance(), refreshGifts()]);
    setRefreshing(false);
  };

  const spendable = balance?.spendable ?? 0;

  return (
    <SafeAreaView style={styles.fill} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <Text style={styles.brand}>NUTDROP</Text>

        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Your available money</Text>
          <Text style={styles.balance} accessibilityLabel={`${formatSats(spendable)} sats available`}>
            {balance ? formatSats(spendable) : '—'}
            <Text style={styles.unit}> sats</Text>
          </Text>
          {balance && balance.reserved > 0 ? (
            <Text style={styles.reserved}>+ {formatSats(balance.reserved)} sats in gifts not yet opened</Text>
          ) : null}
          <Pressable onPress={() => router.push('/topup')} accessibilityRole="button" style={styles.addPill}>
            <Text style={styles.addText}>＋ Add sats</Text>
          </Pressable>
        </View>

        <PrimaryButton
          label="Send a Gift"
          icon="🎁"
          onPress={() => {
            resetDraft();
            router.push('/send/amount');
          }}
          disabled={spendable <= 0}
          accessibilityHint={spendable <= 0 ? 'Add sats first' : undefined}
          style={styles.cta}
        />
        {spendable <= 0 && balance ? (
          <Text style={styles.hint}>Add some sats to your wallet to send your first gift.</Text>
        ) : null}

        {!backupAcknowledged ? (
          <Pressable onPress={() => router.push('/backup')}>
            <Notice tone="warning" title="Back up your wallet">
              Save your recovery phrase so you never lose your sats. Tap to do it now.
            </Notice>
          </Pressable>
        ) : null}

        <View style={styles.sectionHeader}>
          <Text style={styles.section}>Recent activity</Text>
          {gifts.length > 3 ? (
            <Pressable onPress={() => router.push('/gifts')}>
              <Text style={styles.link}>See all</Text>
            </Pressable>
          ) : null}
        </View>
        {gifts.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>💝</Text>
            <Text style={styles.emptyText}>Gifts you send and receive will show up here.</Text>
          </View>
        ) : (
          <View style={{ gap: space.sm }}>
            {gifts.slice(0, 3).map((g) => (
              <GiftListItem
                key={g.id}
                gift={g}
                onPress={g.direction === 'sent' ? () => router.push(`/sent/${g.id}`) : undefined}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.cream },
  content: { padding: space.lg, gap: space.md, width: '100%', maxWidth: 520, alignSelf: 'center' },
  brand: { ...font.label, letterSpacing: 4, color: colors.goldDeep, textAlign: 'center' },
  balanceCard: {
    backgroundColor: colors.ink,
    borderRadius: radius.xl,
    padding: space.lg,
    alignItems: 'center',
    ...shadow.card,
  },
  balanceLabel: { ...font.label, color: '#CFE0D6' },
  balance: { ...font.display, color: colors.white, marginTop: space.sm },
  unit: { fontSize: 20, fontWeight: '700', color: '#CFE0D6' },
  reserved: { ...font.small, color: '#CFE0D6', marginTop: 4 },
  addPill: {
    marginTop: space.md,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
  },
  addText: { ...font.label, color: colors.white },
  cta: { backgroundColor: colors.gold, minHeight: 64 },
  hint: { ...font.small, color: colors.inkMuted, textAlign: 'center', marginTop: -space.sm },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.md },
  section: { ...font.heading, color: colors.ink },
  link: { ...font.label, color: colors.goldDeep },
  empty: { alignItems: 'center', padding: space.xl, backgroundColor: colors.card, borderRadius: radius.lg },
  emptyEmoji: { fontSize: 40 },
  emptyText: { ...font.body, color: colors.inkSoft, textAlign: 'center', marginTop: space.sm },
});
