import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, Platform, ScrollView, StyleSheet, View, type KeyboardEvent, type ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, space } from '../theme';

interface Props {
  children: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  background?: string;
  contentStyle?: ViewStyle;
  edges?: ('top' | 'bottom')[];
}

/**
 * Bottom inset that keeps the footer above the iOS keyboard.
 *
 * KeyboardAvoidingView (and measureInWindow) get this wrong inside iOS sheet
 * modals: coordinates are relative to the sheet, which sits lower than the
 * window, so the send flow's Continue button stayed hidden. Every screen and
 * sheet reaches the bottom of the display, so the overlap is simply the
 * keyboard height minus the bottom safe-area inset this container already pads.
 */
function useKeyboardInset(bottomSafeArea: number) {
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    // Android has no "will" events; with edge-to-edge (enforced since SDK 54)
    // the window no longer resizes for the keyboard, so pad on both platforms.
    const [show, hide] =
      Platform.OS === 'ios'
        ? (['keyboardWillShow', 'keyboardWillHide'] as const)
        : (['keyboardDidShow', 'keyboardDidHide'] as const);
    const subs = [
      Keyboard.addListener(show, (e: KeyboardEvent) => setKeyboardHeight(e.endCoordinates.height)),
      Keyboard.addListener(hide, () => setKeyboardHeight(0)),
    ];
    return () => subs.forEach((sub) => sub.remove());
  }, []);
  return Math.max(0, keyboardHeight - bottomSafeArea);
}

/** Page shell: safe area, cream background, max width for web/tablet, sticky footer for primary actions. */
export function Screen({
  children,
  footer,
  scroll = true,
  background = colors.paper,
  contentStyle,
  edges = ['top', 'bottom'],
}: Props) {
  const insets = useSafeAreaInsets();
  // iOS keyboards cover the home-indicator inset; Android keyboards sit above the nav bar.
  const keyboardInset = useKeyboardInset(Platform.OS === 'ios' && edges.includes('bottom') ? insets.bottom : 0);

  const body = scroll ? (
    <ScrollView
      contentContainerStyle={[styles.content, contentStyle]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.content, styles.fill, contentStyle]}>{children}</View>
  );

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: background }]} edges={edges}>
      <View style={[styles.fill, { paddingBottom: keyboardInset }]}>
        <View style={styles.column}>
          {body}
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  column: { flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center' },
  content: { flexGrow: 1, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.lg },
  footer: { paddingHorizontal: space.lg, paddingBottom: space.md, paddingTop: space.sm, gap: space.sm },
});
