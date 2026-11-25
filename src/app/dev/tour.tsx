import { Redirect } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { runUiTour } from '../../core/dev/ui-tour';
import { colors } from '../../theme';

/** Module-level guard: re-mounts must not start a second tour. */
let tourStarted = false;

/** DEV-ONLY: kicks off the visual tour (see core/dev/ui-tour.ts). */
export default function Tour() {
  const started = useRef(false);
  useEffect(() => {
    if (__DEV__ && !started.current && !tourStarted) {
      started.current = true;
      tourStarted = true;
      void runUiTour();
    }
  }, []);
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper }}>
      <ActivityIndicator color={colors.ink} />
    </View>
  );
}
