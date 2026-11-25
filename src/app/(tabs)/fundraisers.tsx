import { router, useFocusEffect } from 'expo-router';
import { ChevronRight, HandCoins, Lock, ScanLine } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GiftThumb } from '../../components/GiftCard';
import { PrimaryButton } from '../../components/PrimaryButton';
import type { OwnedFundraiser } from '../../core/fundraisers/fundraiser-repository';
import { fundraiserService } from '../../core/fundraisers/fundraiser-service';
import { useAppStore } from '../../state/app-store';
import { colors, fonts, radius, space, type } from '../../theme';
import type { GiftTheme } from '../../types/gift';
import { formatSats } from '../../utils/amount';

interface Supported {
  id: string;
  title: string;
  theme: GiftTheme;
  total: number;
  count: number;
}

/**
 * Fundraisers are unlisted: nobody can browse them. You see the ones you run and
 * the ones you have donated to; anything else arrives as a shared link or QR code.
 */
export default function Fundraisers() {
  const gifts = useAppStore((s) => s.gifts);
  const refreshGifts = useAppStore((s) => s.refreshGifts);
  const [owned, setOwned] = useState<OwnedFundraiser[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setOwned(await fundraiserService.listOwned().catch(() => []));
    await refreshGifts();
  }, [refreshGifts]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const supported = useMemo(() => {
    const ownedIds = new Set(owned.map((f) => f.id));
    const byId = new Map<string, Supported>();
    for (const g of gifts) {
      if (g.direction !== 'sent' || g.delivery !== 'fundraiser' || !g.fundraiserId) continue;
      if (ownedIds.has(g.fundraiserId) || g.status === 'failed') continue;
      const s = byId.get(g.fundraiserId) ?? {
        id: g.fundraiserId,
        title: g.recipientName ?? 'Fundraiser',
        theme: g.theme,
        total: 0,
        count: 0,
      };
      s.total += g.amount;
      s.count += 1;
      byId.set(g.fundraiserId, s);
    }
    return [...byId.values()];
  }, [gifts, owned]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={styles.fill} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.ink} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.h1}>Fundraisers</Text>
          <Pressable
            onPress={() => router.push('/scan')}
            hitSlop={10}
            style={styles.iconBtn}
            accessibilityRole="button"
            accessibilityLabel="Scan a QR code"
          >
            <ScanLine size={20} color={colors.ink} strokeWidth={1.9} />
          </Pressable>
        </View>
        <View style={styles.private}>
          <Lock size={14} color={colors.ink2} strokeWidth={2} />
          <Text style={[type.caption, styles.flex]}>
            Unlisted. Only people you share the link or QR code with can find a fundraiser.
          </Text>
        </View>

        <PrimaryButton
          label="Start a fundraiser"
          icon={HandCoins}
          onPress={() => router.push('/fundraiser/new')}
          style={styles.start}
        />
        <PrimaryButton
          label="Scan a fundraiser code"
          icon={ScanLine}
          variant="secondary"
          onPress={() => router.push('/scan')}
        />

        <Text style={styles.section}>Yours</Text>
        {owned.length === 0 ? (
          <Text style={[type.caption, styles.empty]}>
            Raise sats for a cause. Every donation is locked so only your wallet can collect it.
          </Text>
        ) : (
          owned.map((f) => (
            <Row
              key={f.id}
              theme={f.theme}
              title={f.title}
              sub={`${formatSats(f.collected)} sats collected${f.goal ? ` of ${formatSats(f.goal)}` : ''}`}
              onPress={() => router.push(`/fundraiser/${f.id}`)}
            />
          ))
        )}

        {supported.length ? (
          <>
            <Text style={styles.section}>You supported</Text>
            {supported.map((s) => (
              <Row
                key={s.id}
                theme={s.theme}
                title={s.title}
                sub={`You gave ${formatSats(s.total)} sats${s.count > 1 ? ` in ${s.count} donations` : ''}`}
                onPress={() => router.push(`/fund/${s.id}`)}
              />
            ))}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ theme, title, sub, onPress }: { theme: GiftTheme; title: string; sub: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.row} accessibilityRole="button">
      <GiftThumb theme={theme} size={48} />
      <View style={styles.flex}>
        <Text style={type.label} numberOfLines={1}>
          {title}
        </Text>
        <Text style={type.caption}>{sub}</Text>
      </View>
      <ChevronRight size={18} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  flex: { flex: 1 },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xl, width: '100%', maxWidth: 520, alignSelf: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: space.md },
  h1: { fontFamily: fonts.serif, fontSize: 34, color: colors.ink },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  private: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.sunk,
    marginBottom: space.lg,
  },
  start: { marginBottom: space.sm },
  section: {
    fontFamily: fonts.serif,
    fontSize: 26,
    color: colors.ink,
    marginTop: space.xl,
    paddingBottom: space.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.ink,
  },
  empty: { paddingVertical: space.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
});
