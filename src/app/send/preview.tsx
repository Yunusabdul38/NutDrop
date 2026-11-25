import { router } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { GiftCard } from '../../components/GiftCard';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { useDraftStore } from '../../state/draft-store';
import { colors, font, space } from '../../theme';

/** Exactly what the recipient will see after opening the gift. */
export default function Preview() {
  const { theme, amount, senderName, recipientName, message } = useDraftStore();
  return (
    <Screen
      footer={
        <>
          <PrimaryButton label="Looks perfect" onPress={() => router.push('/send/confirm')} />
          <PrimaryButton label="Edit" variant="ghost" onPress={() => router.back()} />
        </>
      }
    >
      <Text style={styles.title}>This is what they’ll see</Text>
      <GiftCard
        theme={theme}
        amount={amount}
        senderName={senderName.trim() || undefined}
        recipientName={recipientName.trim() || undefined}
        message={message.trim() || undefined}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...font.heading, color: colors.inkSoft, textAlign: 'center', marginBottom: space.lg },
});
