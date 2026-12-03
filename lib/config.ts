// lib/config.ts
import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Resolve the backend API base URL.
 *
 * Priority:
 *   1. EXPO_PUBLIC_API_BASE env var — explicit override, e.g.
 *      `EXPO_PUBLIC_API_BASE=https://api.yourdomain.com npx expo start`
 *      (use this in production builds).
 *   2. The host Expo is already talking to (your PC's LAN IP) — works when the
 *      phone and PC are on the same Wi-Fi. This auto-adapts when your router
 *      assigns a new IP, because Expo Go / dev builds load the JS bundle from
 *      that same host.
 *   3. Emulator loopback (Android emulator reaches host PC via 10.0.2.2).
 */
function resolveApiBase(): string {
  // 1. Explicit override.
  const envUrl = process.env.EXPO_PUBLIC_API_BASE;
  if (envUrl) return envUrl.replace(/\/+$/, '');

  // 2. Derive from the dev server host (phone + PC on the same Wi-Fi).
  //    hostUri looks like "192.168.1.5:8081" or "localhost:8081".
  const hostUri =
    (Constants.expoConfig as { hostUri?: string } | undefined)?.hostUri ??
    (Constants as unknown as { manifest?: { debuggerHost?: string } }).manifest?.debuggerHost;

  if (typeof hostUri === 'string' && hostUri !== '') {
    const host = hostUri.split(':')[0];
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return `http://${host}/secrete/api`;
    }
  }

  // 3. Fallbacks: Android emulator loopback / iOS simulator & web localhost.
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2/secrete/api';
  }
  return 'http://localhost/secrete/api';
}

export const API_BASE = resolveApiBase();

export const APP_NAME = 'SecurePay';

// Shared router path constants used across screens.
// The dashboard screens live in app/dashboard/ with a tab navigator in
// app/dashboard/_layout.tsx (no (tabs) group in this project).
export const DASHBOARD_PATH = '/dashboard/home';
export const WELCOME_PATH = '/dashboard';
