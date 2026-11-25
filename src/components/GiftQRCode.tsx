import { StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { colors, radius, space } from '../theme';

/** QR of the gift URL (never the raw token on its own). */
export function GiftQRCode({ value, size = 220 }: { value: string; size?: number }) {
  return (
    <View style={styles.frame} accessibilityLabel="Gift QR code. Scan to open the gift.">
      <QRCode value={value} size={size} color={colors.ink} backgroundColor={colors.surface} ecl="L" />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    padding: space.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    alignSelf: 'center',
  },
});
