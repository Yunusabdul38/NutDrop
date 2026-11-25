import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ArrowDownToLine } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { FundraiserCard } from '../../components/FundraiserCard';
import { Notice } from '../../components/Notice';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { ShareActions } from '../../components/ShareActions';
import { Supporters } from '../../components/Supporters';
import { NutDropError } from '../../core/cashu/errors';
import { ApiError, type PublicFundraiser } from '../../core/fundraisers/fundraiser-api';
import type { OwnedFundraiser } from '../../core/fundraisers/fundraiser-repository';
import { fundraiserService, fundraiserUrl } from '../../core/fundraisers/fundraiser-service';
import { useAppStore } from '../../state/app-store';
import { colors, fonts, space, type } from '../../theme';
import { formatSats, satsLabel } from '../../utils/amount';

/** Organizer view: share the fundraiser and collect donations into this wallet. */
export default function ManageFundraiser() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const refreshBalance = useAppStore((s) => s.refreshBalance);
  const [owned, setOwned] = useState<OwnedFundraiser | null>(null);
  const [pub, setPub] = useState<PublicFundraiser | null>(null);
  const [collecting, setCollecting] = useState(false);
  const [note, setNote] = useState<{ tone: 'success' | 'danger' | 'info'; text: string } | null>(null);

  const collect = useCallback(async () => {
    setCollecting(true);
    try {
      const res = await fundraiserService.collect(id);
      if (res.count) {
        setNote({
          tone: 'success',
          text: `Collected ${satsLabel(res.amount)} from ${res.count} new donation${res.count === 1 ? '' : 's'}.`,
        });
        void refreshBalance();
      } else if (res.failed) {
        setNote({ tone: 'danger', text: 'Some donations couldn’t be collected right now. We’ll try again next time.' });
      }
      setOwned(await fundraiserService.getOwned(id));
    } catch (err) {
      const msg =
        err instanceof ApiError || err instanceof NutDropError ? err.message : 'Couldn’t check for donations.';
      setNote({ tone: 'danger', text: msg });
    } finally {
      setCollecting(false);
    }
  }, [id, refreshBalance]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        const o = await fundraiserService.getOwned(id);
        if (cancelled) return;
        setOwned(o);
        try {
          const p = await fundraiserService.get(id);
          if (!cancelled) setPub(p);
        } catch (err) {
          if (!cancelled) setNote({ tone: 'danger', text: err instanceof ApiError ? err.message : 'Couldn’t load.' });
        }
        if (!cancelled) void collect();
      })();
      return () => {
        cancelled = true;
      };
    }, [id, collect]),
  );

  if (!owned) {
    return (
      <Screen scroll={false} contentStyle={styles.centered}>
        <ActivityIndicator color={colors.ink} />
      </Screen>
    );
  }

  const url = fundraiserUrl(id);
  const raised = pub?.raised ?? owned.collected;

  return (
    <Screen edges={['bottom']}>
      <FundraiserCard theme={owned.theme} title={owned.title} raised={raised} goal={owned.goal} />

      <View style={styles.stats}>
        <Stat label="Raised" value={formatSats(raised)} />
        <Stat label="Donors" value={String(pub?.donors ?? 0)} />
        <Stat label="In your wallet" value={formatSats(owned.collected)} />
      </View>

      {note ? <Notice tone={note.tone}>{note.text}</Notice> : null}
      <PrimaryButton
        label={collecting ? 'Checking for donations…' : 'Collect donations'}
        icon={ArrowDownToLine}
        variant="secondary"
        onPress={collect}
        loading={collecting}
        style={styles.gap}
      />

      <Text style={styles.section}>Share your fundraiser</Text>
      <ShareActions
        url={url}
        shareLabel="Share fundraiser"
        shareMessage={`Please support “${owned.title}” on NutDrop. Every sat goes straight to the cause.\n\n${url}`}
      />

      <Text style={styles.section}>Supporters</Text>
      {pub ? <Supporters recent={pub.recent} /> : <ActivityIndicator color={colors.ink} />}
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={type.caption}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { justifyContent: 'center', alignItems: 'center' },
  stats: {
    flexDirection: 'row',
    marginVertical: space.lg,
    paddingVertical: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontFamily: fonts.serif, fontSize: 26, color: colors.ink },
  gap: { marginTop: space.sm },
  section: { ...type.title, fontSize: 24, lineHeight: 28, marginTop: space.xl, marginBottom: space.md },
});
