import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Check, Copy, QrCode, Send } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, Share, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { buildShareMessage } from '../core/gifts/gift-link-service';
import { space, type } from '../theme';
import { GiftQRCode } from './GiftQRCode';
import { PrimaryButton } from './PrimaryButton';

interface Props {
  url: string;
  recipientName?: string;
  /** Called after any share action so the gift can move to `shared`. */
  onShared?: () => void;
  /** Show the QR code straight away (giveaways). */
  qrFirst?: boolean;
  /** Override the share-sheet text (fundraisers). The URL is appended if missing. */
  shareMessage?: string;
  /** Override the primary button label. */
  shareLabel?: string;
}

/** Share sheet, QR and copy. Always shares the gift URL, never a bare token. */
export function ShareActions({ url, recipientName, onShared, qrFirst, shareMessage, shareLabel }: Props) {
  const [showQr, setShowQr] = useState(!!qrFirst);
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const message = shareMessage
      ? shareMessage.includes(url)
        ? shareMessage
        : `${shareMessage}\n\n${url}`
      : buildShareMessage(url, recipientName);
    try {
      if (Platform.OS === 'web') {
        const nav = globalThis.navigator as Navigator | undefined;
        if (nav?.share) await nav.share({ title: 'You have a gift', text: message });
        else await copy();
      } else {
        const res = await Share.share({ message });
        if (res.action === Share.dismissedAction) return;
      }
      onShared?.();
    } catch {
      // User cancelled the share sheet.
    }
  };

  const copy = async () => {
    await Clipboard.setStringAsync(url);
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    onShared?.();
  };

  return (
    <View style={styles.wrap}>
      <PrimaryButton
        label={shareLabel ?? (recipientName ? `Send to ${recipientName}` : 'Send the gift')}
        icon={Send}
        onPress={share}
      />
      <View style={styles.row}>
        <PrimaryButton
          label={showQr ? 'Hide QR' : 'QR code'}
          icon={QrCode}
          variant="secondary"
          onPress={() => {
            setShowQr((v) => !v);
            if (!showQr) onShared?.();
          }}
          style={styles.half}
        />
        <PrimaryButton
          label={copied ? 'Copied' : 'Copy link'}
          icon={copied ? Check : Copy}
          variant="secondary"
          onPress={copy}
          style={styles.half}
        />
      </View>
      {showQr ? (
        <Animated.View entering={FadeIn.duration(250)} style={styles.qr}>
          <GiftQRCode value={url} />
          <Text style={type.caption}>Let them scan this with their phone camera.</Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  row: { flexDirection: 'row', gap: space.sm },
  half: { flex: 1, paddingHorizontal: space.sm },
  qr: { alignItems: 'center', gap: space.sm, marginTop: space.md },
});
