// lib/components/PushHandler.tsx
// Mounts once inside the root layout (below AuthProvider). Responsibilities:
//   • Sets the foreground notification presentation handler.
//   • Ensures the Android notification channel exists.
//   • Registers the device for push whenever a token appears (login).
//   • Deregisters when the token disappears (logout).
//   • Listens for notifications received while the app is open and for taps,
//     deep-linking to the notifications inbox.
//
// All remote push behavior is inert inside Expo Go (remote push removed SDK 53+);
// the in-app toast + badge from NotificationPoller still work there.

import React, { useEffect, useContext, useRef, useState } from 'react';
import { router } from 'expo-router';
import { AuthContext } from '../AuthContext';
import {
  setNotificationHandler,
  ensureAndroidChannel,
  registerForPush,
  deregisterFromPush,
  addPushListeners,
} from '../push';

export default function PushHandler() {
  const { token } = useContext(AuthContext);
  const [authReady, setAuthReady] = useState(false);
  const unsubRef = useRef<(() => void) | null>(null);

  // Configure handlers + channel once. These are async and inert in Expo Go.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      await setNotificationHandler();
      await ensureAndroidChannel();
      const unsub = await addPushListeners({
        onReceived: (n) => void n,
        onResponse: () => {
          router.push('/dashboard/notifications');
        },
      });
      if (cancelled) {
        unsub();
      } else {
        unsubRef.current = unsub;
      }
    })();
    return () => {
      cancelled = true;
      unsubRef.current?.();
      unsubRef.current = null;
    };
  }, []);

  // Wait for AsyncStorage to hydrate the token before first navigation is attempted.
  useEffect(() => {
    // AuthProvider loads the stored token in its own effect; by the time this
    // effect runs after the first render, hydration may still be pending. We
    // simply delay one tick so the navigator finishes mounting first.
    const t = setTimeout(() => setAuthReady(true), 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (token) {
      // Fire and forget — a failure simply means no push until next login.
      registerForPush(token);
    } else {
      deregisterFromPush(token);
    }
  }, [token, authReady]);

  return null;
}
