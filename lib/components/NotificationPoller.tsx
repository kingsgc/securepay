// app/components/NotificationPoller.tsx
// Polls the notification inbox while the app is open.
// Shows an in-app toast when a new notification arrives and exposes the
// unread count via the AuthContext (`unreadCount`) so any screen can badge it.

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { AuthContext } from '../AuthContext';
import { NotificationService, type AppNotification } from '../../lib/api';

const POLL_INTERVAL_MS = 30_000;

type PollerContextType = {
  unreadCount: number;
  refresh: () => void;
};

export const NotificationPollerContext = createContext<PollererValue>({
  unreadCount: 0,
  refresh: () => {},
});
type PollererValue = PollerContextType;

export function useUnreadCount() {
  return useContext(NotificationPollerContext);
}

type ToastState = {
  title: string;
  message: string;
} | null;

export function NotificationPoller({ children }: { children: React.ReactNode }) {
  const { token } = useContext(AuthContext);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toast, setToast] = useState<ToastState>(null);
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const lastSeenId = useRef<number | null>(null);
  const mounted = useRef(true);

  const refresh = useCallback(async () => {
    if (!token) {
      setUnreadCount(0);
      return;
    }
    try {
      const data = await NotificationService.list(token, { page: 1, limit: 5 });
      if (!mounted.current) return;
      setUnreadCount(data.unread);

      const newest = data.notifications[0] as AppNotification | undefined;
      if (newest) {
        const isFirstLoad = lastSeenId.current === null;
        const isNew = !isFirstLoad && newest.id > lastSeenId.current!;
        const isUnread = !newest.is_read;
        if (isNew && isUnread) {
          setToast({ title: newest.title, message: newest.message });
        }
        lastSeenId.current = newest.id;
      }
    } catch {
      // Silent — polling errors shouldn't disturb the user.
    }
  }, [token]);

  useEffect(() => {
    mounted.current = true;
    if (!token) {
      lastSeenId.current = null;
      setUnreadCount(0);
      return;
    }
    refresh();
    const timer = setInterval(refresh, POLL_INTERVAL_MS);
    return () => {
      mounted.current = false;
      clearInterval(timer);
    };
  }, [token, refresh]);

  // Animate the toast in, then auto-hide after 4 seconds.
  useEffect(() => {
    if (!toast) return;
    toastOpacity.setValue(0);
    Animated.timing(toastOpacity, { toValue: 1, duration: 220, useNativeDriver: true }).start();
    const hide = setTimeout(() => {
      Animated.timing(toastOpacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(
        () => setToast(null),
      );
    }, 4000);
    return () => clearTimeout(hide);
  }, [toast, toastOpacity]);

  return (
    <NotificationPollerContext.Provider value={{ unreadCount, refresh }}>
      <View style={styles.flex}>
        {children}
        {toast && (
          <Animated.View
            style={[styles.toast, { opacity: toastOpacity }]}
            pointerEvents="box-none"
          >
            <Pressable
              style={styles.toastCard}
              onPress={() => {
                setToast(null);
                router.push('/dashboard/notifications');
              }}
            >
              <Text style={styles.toastTitle} numberOfLines={1}>
                🔔 {toast.title}
              </Text>
              <Text style={styles.toastMessage} numberOfLines={2}>
                {toast.message}
              </Text>
            </Pressable>
          </Animated.View>
        )}
      </View>
    </NotificationPollerContext.Provider>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  toast: {
    position: 'absolute',
    top: 50,
    left: 16,
    right: 16,
  },
  toastCard: {
    backgroundColor: '#0f172a',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  toastTitle: { color: '#f8fafc', fontWeight: '700', fontSize: 14 },
  toastMessage: { color: '#cbd5e1', fontSize: 13, marginTop: 2, lineHeight: 18 },
});
