// lib/AuthContext.tsx
import React, { createContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ProfileService, type UserProfile, type DealStats } from './api';
import { biometricService } from './BiometricService';

type AuthContextType = {
  token: string | null;
  setToken: (t: string | null) => void;
  user: UserProfile | null;
  setUser: (u: UserProfile | null) => void;
  /** Deal stats from the latest profile fetch. */
  stats: DealStats | null;
  /** Re-fetch the profile from /auth/profile.php and update user + stats. */
  refreshUser: (currentToken?: string | null) => Promise<UserProfile | null>;
  /** True while the stored token is still being read from AsyncStorage. */
  loading: boolean;
  /** True when the session is locked behind the Quick Unlock Screen */
  isLocked: boolean;
  /** Unlock the current session */
  unlockSession: () => void;
  /** Manually lock the current session */
  lockSession: () => void;
};

export const AuthContext = createContext<AuthContextType>({
  token: null,
  setToken: () => {},
  user: null,
  setUser: () => {},
  stats: null,
  refreshUser: async (_currentToken?: string | null) => null,
  loading: true,
  isLocked: false,
  unlockSession: () => {},
  lockSession: () => {},
});

const USER_KEY = 'authUser';
const GRACE_PERIOD_MS = 15000; // 15 seconds grace period before app locks on background

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [token, setTokenState] = useState<string | null>(null);
  const [user, setUserState] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<DealStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [isLocked, setIsLocked] = useState(false);

  const lastBackgroundTime = useRef<number | null>(null);
  const appState = useRef<AppStateStatus>(AppState.currentState);

  // Hydrate token + cached user on launch.
  useEffect(() => {
    (async () => {
      try {
        const [storedToken, storedUser] = await Promise.all([
          AsyncStorage.getItem('authToken'),
          AsyncStorage.getItem(USER_KEY),
        ]);
        if (storedToken) setTokenState(storedToken);
        if (storedUser) {
          try {
            setUserState(JSON.parse(storedUser) as UserProfile);
          } catch {
            // Corrupt cache — ignore.
          }
        }
        // If a session exists on cold launch, lock the app so the user unlocks it
        if (storedToken && storedUser) {
          const bioEnabled = await biometricService.isBiometricLoginEnabled();
          if (bioEnabled) {
            setIsLocked(true);
          }
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Listen to AppState (background -> foreground) to lock the app upon return
  useEffect(() => {
    const subscription = AppState.addEventListener('change', async (nextAppState) => {
      const prev = appState.current;
      appState.current = nextAppState;

      if (prev === 'active' && (nextAppState === 'inactive' || nextAppState === 'background')) {
        lastBackgroundTime.current = Date.now();
      } else if (
        (prev === 'background' || prev === 'inactive') &&
        nextAppState === 'active'
      ) {
        if (token && lastBackgroundTime.current) {
          const elapsed = Date.now() - lastBackgroundTime.current;
          if (elapsed > GRACE_PERIOD_MS) {
            const bioEnabled = await biometricService.isBiometricLoginEnabled();
            if (bioEnabled) {
              setIsLocked(true);
            }
          }
        }
        lastBackgroundTime.current = null;
      }
    });

    return () => {
      subscription.remove();
    };
  }, [token]);

  const setUser = useCallback((u: UserProfile | null) => {
    setUserState(u);
    if (u) {
      AsyncStorage.setItem(USER_KEY, JSON.stringify(u)).catch(() => {});
    } else {
      AsyncStorage.removeItem(USER_KEY).catch(() => {});
    }
  }, []);

  /** Pull fresh profile data (balance, stats, KYC) from the API. */
  const refreshUser = useCallback(
    async (currentToken?: string | null): Promise<UserProfile | null> => {
      const t = currentToken ?? token;
      if (!t) return null;
      try {
        const { profile, stats: dealStats } = await ProfileService.fetch(t);
        setUser(profile);
        setStats(dealStats);
        return profile;
      } catch {
        return null;
      }
    },
    [token, setUser],
  );

  const setToken = useCallback(
    async (t: string | null) => {
      if (t) {
        await AsyncStorage.setItem('authToken', t);
        setIsLocked(false);
      } else {
        await AsyncStorage.multiRemove(['authToken', USER_KEY]);
        setUserState(null);
        setStats(null);
        setIsLocked(false);
      }
      setTokenState(t);
    },
    [],
  );

  const unlockSession = useCallback(() => {
    setIsLocked(false);
  }, []);

  const lockSession = useCallback(() => {
    if (token) {
      setIsLocked(true);
    }
  }, [token]);

  return (
    <AuthContext.Provider
      value={{
        token,
        setToken,
        user,
        setUser,
        stats,
        refreshUser,
        loading,
        isLocked,
        unlockSession,
        lockSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
