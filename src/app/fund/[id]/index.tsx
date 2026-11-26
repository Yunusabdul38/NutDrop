import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Download, HandHeart, Smartphone } from 'lucide-react-native';
import { ANDROID_APP_URL } from '../../../config';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { FundraiserCard } from '../../../components/FundraiserCard';
import { Notice } from '../../../components/Notice';
import { PrimaryButton } from '../../../components/PrimaryButton';
import { Screen } from '../../../components/Screen';
import { Supporters } from '../../../components/Supporters';
import { ApiError, type PublicFundraiser } from '../../../core/fundraisers/fundraiser-api';
import { fundraiserService } from '../../../core/fundraisers/fundraiser-service';
import { useAppStore } from '../../../state/app-store';
import { colors, giftThemes, space, type } from '../../../theme';
import { formatSats } from '../../../utils/amount';

/** Public fundraiser page (app and web). */
export default function FundraiserPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const status = useAppStore((s) => s.status);
  const [f, setF] = useState<PublicFundraiser | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      fundraiserService
        .get(id)
        .then((data) => !cancelled && setF(data))
        .catch(
          (err) => !cancelled && setError(err instanceof ApiError ? err.message : 'Couldn’t load this fundraiser.'),
        );
      return () => {
        cancelled = true;
      };
    }, [id]),
  );

  if (error) {
    return (
      <Screen contentStyle={styles.centered}>
        <Notice tone="danger" title="Fundraiser unavailable">
          {error}
        </Notice>
      </Screen>
    );
  }
  if (!f) {
    return (
      <Screen scroll={false} contentStyle={styles.centered}>
        <ActivityIndicator color={colors.ink} />
      </Screen>
    );
  }

  const web = Platform.OS === 'web';
  const pct = f.goal ? Math.min(100, Math.round((f.raised / f.goal) * 100)) : null;
  const donate = () => {
    if (status === 'ready') router.push(`/fund/${id}/donate`);
    else router.push('/welcome');
  };

  return (
    <Screen
      background={giftThemes[f.theme].page}
      footer={
        web ? (
          <PrimaryButton
            label="Open in NutDrop to donate"
            icon={Smartphone}
            onPress={() => globalThis.location.assign(`nutdrop://fund/${id}`)}
          />
        ) : (
          <PrimaryButton label="Donate" icon={HandHeart} onPress={donate} />
        )
      }
    >
      <Stack.Screen
        options={{ headerStyle: { backgroundColor: giftThemes[f.theme].page }, headerShadowVisible: false }}
      />
      <FundraiserCard theme={f.theme} title={f.title} raised={f.raised} goal={f.goal} />
      <View style={styles.head}>
        <Text style={type.overline}>Fundraiser{f.organizer ? ` · by ${f.organizer}` : ''}</Text>
        <Text style={styles.title}>{f.title}</Text>
        <Text style={styles.progress}>
          {formatSats(f.raised)} sats from {f.donors} {f.donors === 1 ? 'person' : 'people'}
          {pct !== null ? ` · ${pct}% of ${formatSats(f.goal!)}` : ''}
        </Text>
      </View>
      {f.story ? <Text style={[type.body, styles.story]}>{f.story}</Text> : null}
      <Text style={styles.section}>Supporters</Text>
      <Supporters recent={f.recent} />
      {web ? (
        <View style={styles.webNote}>
          <Notice tone="info">Donating needs the NutDrop app. Get it for Android, then open this page again.</Notice>
          <PrimaryButton
            label="Get the Android app"
            icon={Download}
            variant="secondary"
            onPress={() => globalThis.location.assign(ANDROID_APP_URL)}
            style={styles.download}
          />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  centered: { justifyContent: 'center' },
  head: { gap: space.xs, marginTop: space.lg },
  title: { ...type.title },
  progress: { ...type.label, color: colors.ink2 },
  story: { marginTop: space.md },
  section: { ...type.title, fontSize: 24, lineHeight: 28, marginTop: space.xl, marginBottom: space.sm },
  webNote: { marginTop: space.lg, gap: space.md },
  download: { alignSelf: 'stretch' },
});
