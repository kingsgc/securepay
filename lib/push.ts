// lib/push.ts
// Push notifications via expo-notifications + the Expo Push service.
//
// Flow:
//   1. After login, `registerForPush()` asks the OS for permission, gets an Expo
//      push token, and POSTs it to /push/register_token.php.
//   2. The backend stores the token in user_push_tokens and can then reach this
//      device via https://exp.host/--/api/v2/push/send (works on iOS + Android).
//   3. On logout, `deregisterFromPush()` removes the token from the backend.
//
// IMPORTANT — Expo Go:
//   Remote push was removed from Expo Go in SDK 53. Importing expo-notifications
//   there triggers its auto-registration side effect and logs errors. All helpers
//   here therefore lazily import the module and no-op when running in Expo Go.
//   Use a development build (`npx expo run:android` or `eas build`) for push.

import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { API_BASE } from './config';

/** True when running inside the Expo Go sandbox (no remote push support). */
export const isExpoGo = Constants.appOwnership === 'expo';

type NotificationsModule = typeof import('expo-notifications');

/** Lazy-load expo-notifications; null in Expo Go (and on web where unsupported). */
async function getNotifications(): Promise<NotificationsModule | null> {
  if (isExpoGo) return null;
  try {
    return await import('expo-notifications');
  } catch {
    return null;
  }
}

/** Configure foreground presentation. No-op in Expo Go. */
export async function setNotificationHandler(): Promise<void> {
  const Notifications = await getNotifications();
  if (!Notifications) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
}

/** Ask the OS for notification permission (returns false when denied/unsupported). */
export async function requestPermission(): Promise<boolean> {
  const Notifications = await getNotifications();
  if (!Notifications) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

/** Get (or create) the Expo push token for this device. Null in Expo Go. */
export async function getExpoPushToken(): Promise<string | null> {
  const Notifications = await getNotifications();
  if (!Notifications) return null;
  try {
    const projectId = process.env.EXPO_PUBLIC_PROJECT_ID;
    const res = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );
    return res.data ?? null;
  } catch {
    // Emulators without Play Services / simulators without a push entitlement.
    return null;
  }
}

/** POST the token to the backend. */
export async function registerTokenOnBackend(
  token: string | null,
  pushToken: string,
): Promise<boolean> {
  if (!token) return false;
  try {
    const res = await fetch(`${API_BASE}/push/register_token.php`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        expo_push_token: pushToken,
        platform: Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
        device_name: Platform.OS,
      }),
    });
    const data = await res.json();
    return Boolean(data.success);
  } catch {
    return false;
  }
}

/** Remove the token from the backend (call on logout). */
export async function deregisterTokenFromBackend(
  token: string | null,
  pushToken: string,
): Promise<void> {
  if (!token) return;
  try {
    await fetch(`${API_BASE}/push/unregister_token.php`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ expo_push_token: pushToken }),
    });
  } catch {
    // Best-effort.
  }
}

/**
 * Full registration flow. Safe to call on every login — the backend upserts by
 * token, so repeats are idempotent. Returns the Expo push token or null.
 */
export async function registerForPush(authToken: string | null): Promise<string | null> {
  if (isExpoGo) return null;
  const granted = await requestPermission();
  if (!granted) return null;

  const pushToken = await getExpoPushToken();
  if (!pushToken) return null;

  const ok = await registerTokenOnBackend(authToken, pushToken);
  return ok ? pushToken : null;
}

/** Full deregistration flow (call on logout). */
export async function deregisterFromPush(authToken: string | null): Promise<void> {
  if (isExpoGo) return;
  const pushToken = await getExpoPushToken();
  if (pushToken) {
    await deregisterTokenFromBackend(authToken, pushToken);
  }
}

/** Android requires a notification channel before any push shows. */
export async function ensureAndroidChannel(): Promise<void> {
  const Notifications = await getNotifications();
  if (!Notifications || Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('default', {
    name: 'General notifications',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#2563eb',
  });
}

export type PushListeners = {
  onReceived: (notification: import('expo-notifications').Notification) => void;
  onResponse: (response: import('expo-notifications').NotificationResponse) => void;
};

/**
 * Install foreground + tap listeners. Returns an unsubscribe function.
 * Returns a no-op in Expo Go (remote listeners removed with SDK 53+).
 */
export async function addPushListeners(listeners: PushListeners): Promise<() => void> {
  const Notifications = await getNotifications();
  if (!Notifications) return () => {};
  const received = Notifications.addNotificationReceivedListener(listeners.onReceived);
  const response = Notifications.addNotificationResponseReceivedListener(listeners.onResponse);
  return () => {
    received.remove();
    response.remove();
  };
}
