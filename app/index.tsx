// app/index.tsx
// Entry redirect: sends the user to the dashboard when signed in, otherwise to
// the login screen.
//
// "Attempted to navigate before mounting the Root Layout component" happens when
// router.replace() runs before the root navigator state exists. Two gates prevent
// that:
//   1. useRootNavigationState() — null until the root layout has mounted.
//   2. auth `loading` — true while AsyncStorage hydration is still in flight, so
//      we don't redirect to /login on a token that is about to appear.

import { useEffect, useContext } from 'react';
import { ActivityIndicator, View, StyleSheet } from 'react-native';
import { router, useRootNavigationState } from 'expo-router';
import { AuthContext } from '../lib/AuthContext';
import { useTheme } from '../lib/theme';

export default function RootIndex() {
  const theme = useTheme();
  const { token, loading } = useContext(AuthContext);
  const navigationState = useRootNavigationState();

  const ready = Boolean(navigationState?.key) && !loading;

  useEffect(() => {
    if (ready) {
      router.replace(token ? '/dashboard/home' : '/login');
    }
  }, [ready, token]);

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ActivityIndicator size="large" color={theme.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
