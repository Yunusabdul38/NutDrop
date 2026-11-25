import { router, useFocusEffect } from 'expo-router';
import { ArrowUpRight, ChevronRight, HandCoins, Plus, ShieldCheck } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GiftListItem } from '../../components/GiftListItem';
import { GiftThumb } from '../../components/GiftCard';
import { fundraiserService } from '../../core/fundraisers/fundraiser-service';
import type { OwnedFundraiser } from '../../core/fundraisers/fundraiser-repository';
import { PrimaryButton } from '../../components/PrimaryButton';
import { useAppStore } from '../../state/app-store';
import { IS_TEST_MINT } from '../../config';
import { useDraftStore } from '../../state/draft-store';
import { colors, fonts, radius, space, type } from '../../theme';
import { formatSats } from '../../utils/amount';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export default function Home() {
  const { balance, gifts, refreshBalance, refreshGifts, backupAcknowledged } = useAppStore();
  const resetDraft = useDraftStore((s) => s.reset);
  const [refreshing, setRefreshing] = useState(false);
  const [funds, setFunds] = useState<OwnedFundraiser[]>([]);

  useFocusEffect(
    useCallback(() => {
      void refreshBalance();
      void refreshGifts();
      fundraiserService.listOwned().then(setFunds, () => {});
    }, [refreshBalance, refreshGifts]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshBalance(), refreshGifts()]);
    setRefreshing(false);
  };

  const spendable = balance?.spendable ?? 0;
  const recent = gifts.slice(0, 4);

  return (
    <SafeAreaView style={styles.fill} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.ink} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.brand}>NutDrop</Text>
          {IS_TEST_MINT ? (
            <View style={styles.testTag} accessibilityLabel="Test mode: these sats have no real value">
              <Text style={styles.testTagText}>Test mode</Text>
            </View>
          ) : (
            <Text style={type.caption}>{greeting()}</Text>
          )}
        </View>

        <View style={styles.balanceBlock}>
          <Text style={type.overline}>Available to gift</Text>
          <View style={styles.balanceRow}>
            <Text style={styles.balance} accessibilityLabel={`${formatSats(spendable)} sats available`}>
              {balance ? formatSats(spendable) : '—'}
            </Text>
            <Text style={styles.unit}>sats</Text>
          </View>
          {balance && balance.reserved > 0 ? (
            <Text style={type.caption}>{formatSats(balance.reserved)} sats waiting in unopened gifts</Text>
          ) : null}
        </View>

        <View style={styles.actions}>
          <PrimaryButton
            label="Send a gift"
            iconRight={ArrowUpRight}
            onPress={() => {
              resetDraft();
              router.push('/send/amount');
            }}
            disabled={spendable <= 0}
            style={styles.flex}
          />
          <PrimaryButton
            label="Add"
            icon={Plus}
            variant="secondary"
            onPress={() => router.push('/topup')}
            style={styles.addBtn}
          />
        </View>
        {spendable <= 0 && balance ? (
          <Text style={[type.caption, styles.hint]}>Add some sats first, then send your first gift.</Text>
        ) : null}

        {!backupAcknowledged ? (
          <Pressable onPress={() => router.push('/backup')} style={styles.backup} accessibilityRole="button">
            <ShieldCheck size={20} color={colors.ink} strokeWidth={1.8} />
            <View style={styles.flex}>
              <Text style={type.label}>Back up your wallet</Text>
              <Text style={type.caption}>Save your recovery phrase so you never lose your sats.</Text>
            </View>
            <Text style={styles.link}>Back up</Text>
          </Pressable>
        ) : null}

        <View style={styles.sectionHeader}>
          <Text style={styles.section}>Fundraisers</Text>
        </View>
        {funds.map((f) => (
          <Pressable
            key={f.id}
            onPress={() => router.push(`/fundraiser/${f.id}`)}
            style={styles.fundRow}
            accessibilityRole="button"
          >
            <GiftThumb theme={f.theme} size={44} />
            <View style={styles.flex}>
              <Text style={type.label} numberOfLines={1}>
                {f.title}
              </Text>
              <Text style={type.caption}>
                {formatSats(f.collected)} sats collected{f.goal ? ` of ${formatSats(f.goal)}` : ''}
              </Text>
            </View>
            <ChevronRight size={18} color={colors.muted} />
          </Pressable>
        ))}
        <Pressable onPress={() => router.push('/fundraiser/new')} style={styles.fundRow} accessibilityRole="button">
          <View style={styles.fundIcon}>
            <HandCoins size={20} color={colors.ink} strokeWidth={1.8} />
          </View>
          <View style={styles.flex}>
            <Text style={type.label}>Start a fundraiser</Text>
            <Text style={type.caption}>One link anyone can donate to. Only you can collect.</Text>
          </View>
          <ChevronRight size={18} color={colors.muted} />
        </Pressable>

        <View style={styles.sectionHeader}>
          <Text style={styles.section}>Recent gifts</Text>
          {gifts.length > recent.length ? (
            <Pressable onPress={() => router.push('/gifts')} hitSlop={8}>
              <Text style={styles.link}>See all</Text>
            </Pressable>
          ) : null}
        </View>
        {recent.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Nothing here yet</Text>
            <Text style={type.caption}>Gifts you send and receive will show up here.</Text>
          </View>
        ) : (
          <View>
            {recent.map((g, i) => (
              <GiftListItem
                key={g.id}
                gift={g}
                last={i === recent.length - 1}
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
  fill: { flex: 1, backgroundColor: colors.paper },
  flex: { flex: 1 },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xl, width: '100%', maxWidth: 520, alignSelf: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: space.md },
  brand: { fontFamily: fonts.serif, fontSize: 26, color: colors.ink },
  testTag: {
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  testTagText: { fontFamily: fonts.sansSemibold, fontSize: 12, color: colors.ink2, letterSpacing: 0.3 },
  balanceBlock: { paddingTop: space.lg, paddingBottom: space.lg, gap: 4 },
  balanceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  balance: { fontFamily: fonts.serif, fontSize: 64, lineHeight: 70, letterSpacing: -1.5, color: colors.ink },
  unit: { fontFamily: fonts.sansSemibold, fontSize: 18, color: colors.ink2 },
  actions: { flexDirection: 'row', gap: space.sm + 2 },
  addBtn: { paddingHorizontal: space.lg },
  hint: { marginTop: space.sm },
  backup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    marginTop: space.lg,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: space.xl,
    marginBottom: space.xs,
    paddingBottom: space.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.ink,
  },
  section: { fontFamily: fonts.serif, fontSize: 26, color: colors.ink },
  link: { fontFamily: fonts.sansSemibold, fontSize: 14, color: colors.ink, textDecorationLine: 'underline' },
  fundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  fundIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { paddingVertical: space.xl, gap: 4 },
  emptyTitle: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink },
});
