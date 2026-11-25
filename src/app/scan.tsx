import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Camera, ClipboardPaste, X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '../components/PrimaryButton';
import { parseNutDropLink } from '../core/links/parse-link';
import { handOffGiftLink } from '../hooks/useGiftLink';
import { colors, fonts, radius, space, type } from '../theme';

/**
 * In-app QR scanner: opens NutDrop gift and fundraiser codes directly in the app.
 * "Paste a link" handles links that arrive as text (an email read on a laptop, a chat),
 * and simulators, which have no camera.
 */
export default function Scan() {
  const [permission, requestPermission] = useCameraPermissions();
  const [message, setMessage] = useState<string | null>(null);
  const handled = useRef(false);

  const open = (data: string, source: 'scan' | 'paste') => {
    if (handled.current) return;
    const link = parseNutDropLink(data);
    if (!link) {
      setMessage(
        source === 'scan'
          ? 'That QR code isn’t a NutDrop gift or fundraiser.'
          : 'Copy a NutDrop gift or fundraiser link first, then tap Paste.',
      );
      return;
    }
    handled.current = true;
    Haptics.selectionAsync().catch(() => {});
    if (link.kind === 'gift') {
      handOffGiftLink(data);
      router.replace(`/gift/${link.id}`);
    } else {
      router.replace(`/fund/${link.id}`);
    }
  };
  const onScan = ({ data }: BarcodeScanningResult) => open(data, 'scan');
  const paste = async () => open((await Clipboard.getStringAsync().catch(() => '')) ?? '', 'paste');

  const pasteButton = (
    <PrimaryButton
      label="Paste a link"
      icon={ClipboardPaste}
      variant="secondary"
      onPress={paste}
      style={styles.pasteBtn}
    />
  );

  const close = (
    <Pressable onPress={() => router.back()} hitSlop={12} style={styles.close} accessibilityLabel="Close scanner">
      <X size={22} color="#fff" />
    </Pressable>
  );

  if (!permission) return <View style={styles.fill} />;

  if (!permission.granted) {
    return (
      <SafeAreaView style={[styles.fill, styles.ask]}>
        {close}
        <View style={styles.askBody}>
          <Camera size={36} color="#fff" strokeWidth={1.6} />
          <Text style={styles.askTitle}>Scan a NutDrop code</Text>
          <Text style={styles.askText}>Allow the camera to open gifts and fundraisers from a QR code.</Text>
          <PrimaryButton
            label={permission.canAskAgain ? 'Allow camera' : 'Open Settings'}
            onPress={() => (permission.canAskAgain ? requestPermission() : Linking.openSettings())}
            variant="secondary"
            style={styles.askBtn}
          />
          {pasteButton}
          {message ? <Text style={styles.askText}>{message}</Text> : null}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.fill}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={onScan}
      />
      <SafeAreaView style={styles.overlay} pointerEvents="box-none">
        {close}
        <View style={styles.center} pointerEvents="none">
          <View style={styles.frame} />
        </View>
        <View style={styles.bottom}>
          <Text style={styles.hint}>{message ?? 'Point at a gift or fundraiser QR code'}</Text>
          {pasteButton}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#000' },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  close: {
    alignSelf: 'flex-end',
    margin: space.md,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  frame: { width: 250, height: 250, borderRadius: radius.lg, borderWidth: 3, borderColor: 'rgba(255,255,255,0.9)' },
  bottom: { padding: space.lg, alignItems: 'center', gap: space.md },
  pasteBtn: { alignSelf: 'stretch' },
  hint: {
    fontFamily: fonts.sansSemibold,
    fontSize: 15,
    color: '#fff',
    textAlign: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  ask: { backgroundColor: colors.ink },
  askBody: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.md },
  askTitle: { ...type.title, color: '#fff', textAlign: 'center' },
  askText: { ...type.body, color: 'rgba(255,255,255,0.75)', textAlign: 'center' },
  askBtn: { alignSelf: 'stretch', marginTop: space.md },
});
