import { StyleSheet, useWindowDimensions, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { colors, radius } from '../theme';

/**
 * A QR code of a link on the live site (never a raw token on its own).
 *
 * Tuned to scan reliably with any phone camera:
 * - pure black on pure white (maximum contrast, no tinted paper)
 * - a 4-module quiet zone, as the QR spec requires
 * - as large as the screen allows, because gift links carry the whole gift and
 *   make dense codes
 * - error correction chosen by length: short links (fundraisers) get M for
 *   damage tolerance; long gift links stay at L so modules stay big
 */
export function GiftQRCode({ value, size, label }: { value: string; size?: number; label?: string }) {
  const { width } = useWindowDimensions();
  const side = size ?? Math.round(Math.min(width - 64, 340));
  const ecl = value.length <= 300 ? 'M' : 'L';
  // Quiet zone of ~4 modules. Module count grows with data, so estimate it from the length.
  const modules = value.length <= 300 ? 45 : value.length <= 900 ? 85 : 120;
  const quiet = Math.max(12, Math.round((side / (modules + 8)) * 4));

  return (
    <View
      style={styles.frame}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label ?? 'QR code. Scan it with a phone camera to open the link.'}
    >
      <QRCode value={value} size={side} color="#000000" backgroundColor="#FFFFFF" ecl={ecl} quietZone={quiet} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    alignSelf: 'center',
  },
});
