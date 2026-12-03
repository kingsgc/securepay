// app/dashboard/notifications.tsx
// Notification inbox — list, mark read, mark all read.
// Talks to GET/POST /notifications/user_notifications.php via services/api.ts.

import React, { useCallback, useContext, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Bell,
  Megaphone,
  Mail,
  Settings,
  ShieldAlert,
  CheckCheck,
  BellOff,
  CheckCircle2,
} from 'lucide-react-native';
import { AuthContext } from '../../lib/AuthContext';
import { useTheme } from '../../lib/theme';
import { NotificationService, type AppNotification } from '../../lib/api';
import { ScreenBackground } from '../../lib/components/ScreenBackground';
import { AppHeader } from '../../lib/components/AppHeader';
import { GlassCard } from '../../lib/components/GlassCard';

function getNotificationIcon(type: string, theme: ReturnType<typeof useTheme>) {
  switch (type) {
    case 'broadcast':
      return <Megaphone size={18} color={theme.info} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />;
    case 'email':
      return <Mail size={18} color={theme.primary} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />;
    case 'system':
      return <Settings size={18} color={theme.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />;
    case 'kyc':
    case 'security':
      return <ShieldAlert size={18} color={theme.warning} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />;
    default:
      return <Bell size={18} color={theme.primary} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />;
  }
}

function timeAgo(iso: string): string {
  const then = new Date(iso.replace(' ', 'T')).getTime();
  if (Number.isNaN(then)) return iso;
  const diff = Math.max(0, Date.now() - then);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(then).toLocaleDateString();
}

export default function NotificationsScreen() {
  const { token } = useContext(AuthContext);
  const theme = useTheme();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (nextPage: number, replace: boolean) => {
      if (!token) return;
      try {
        const data = await NotificationService.list(token, { page: nextPage, limit: 20 });
        setItems((prev) => (replace ? data.notifications : [...prev, ...data.notifications]));
        setUnread(data.unread);
        setHasMore(data.has_more);
        setPage(nextPage);
      } catch (e) {
        if (replace) Alert.alert('Error', e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token],
  );

  useEffect(() => {
    load(1, true);
  }, [load]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    load(1, true);
  }, [load]);

  const markRead = useCallback(
    async (n: AppNotification) => {
      if (!token || n.is_read) return;
      // Optimistic update.
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
      setUnread((u) => Math.max(0, u - 1));
      try {
        await NotificationService.markRead(token, n.id);
      } catch {
        // Revert on failure.
        setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: false } : x)));
        setUnread((u) => u + 1);
      }
    },
    [token],
  );

  const markAll = useCallback(async () => {
    if (!token || unread === 0) return;
    setItems((prev) => prev.map((x) => ({ ...x, is_read: true })));
    const before = unread;
    setUnread(0);
    try {
      await NotificationService.markAllRead(token);
    } catch {
      setItems((prev) => prev.map((x) => ({ ...x, is_read: false })));
      setUnread(before);
      Alert.alert('Error', 'Could not mark all as read. Try again.');
    }
  }, [token, unread]);

  const renderItem = ({ item }: { item: AppNotification }) => (
    <GlassCard
      style={[
        styles.itemCard,
        !item.is_read && {
          backgroundColor: theme.isDark ? 'rgba(30, 41, 59, 0.90)' : 'rgba(255, 255, 255, 0.95)',
          borderColor: theme.primary,
        },
      ]}
      onPress={() => markRead(item)}
    >
      <View
        style={[
          styles.itemIconBadge,
          {
            backgroundColor: theme.isDark
              ? 'rgba(255, 255, 255, 0.07)'
              : 'rgba(15, 23, 42, 0.05)',
          },
        ]}
      >
        {getNotificationIcon(item.type, theme)}
      </View>
      <View style={styles.itemBody}>
        <View style={styles.itemTopRow}>
          <Text
            style={[
              styles.itemTitle,
              { color: theme.text },
              !item.is_read && { fontWeight: '800' },
            ]}
            numberOfLines={1}
          >
            {item.title}
          </Text>
          {!item.is_read && <View style={[styles.dot, { backgroundColor: theme.primary }]} />}
        </View>
        <Text style={[styles.itemMessage, { color: theme.muted }]} numberOfLines={2}>
          {item.message}
        </Text>
        <Text style={[styles.itemTime, { color: theme.muted }]}>{timeAgo(item.created_at)}</Text>
      </View>
    </GlassCard>
  );

  return (
    <ScreenBackground>
      <AppHeader
        title="Notifications"
        subtitle={unread > 0 ? `${unread} unread` : 'Inbox'}
        showBack={true}
        rightAction={
          unread > 0 ? (
            <TouchableOpacity
              onPress={markAll}
              style={[
                styles.markAllBtn,
                {
                  backgroundColor: theme.isDark
                    ? 'rgba(59, 130, 246, 0.18)'
                    : 'rgba(37, 99, 235, 0.12)',
                },
              ]}
              activeOpacity={0.7}
            >
              <CheckCheck size={16} color={theme.primary} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            </TouchableOpacity>
          ) : null
        }
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.primary}
              colors={[theme.primary]}
            />
          }
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (hasMore && !refreshing) load(page + 1, false);
          }}
          ListEmptyComponent={
            <GlassCard style={styles.emptyCard}>
              <View
                style={[
                  styles.emptyIconCircle,
                  {
                    backgroundColor: theme.isDark
                      ? 'rgba(255, 255, 255, 0.08)'
                      : 'rgba(15, 23, 42, 0.05)',
                  },
                ]}
              >
                <BellOff size={32} color={theme.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
              </View>
              <Text style={[styles.emptyTitle, { color: theme.text }]}>No notifications yet</Text>
              <Text style={[styles.emptySub, { color: theme.muted }]}>
                Alerts about your escrow deals, wallet activity, and verification updates will appear here.
              </Text>
            </GlassCard>
          }
          ListFooterComponent={hasMore ? <ActivityIndicator style={styles.footer} color={theme.primary} /> : null}
        />
      )}
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
    gap: 12,
  },
  markAllBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemCard: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    borderRadius: 18,
  },
  itemIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  itemBody: { flex: 1 },
  itemTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  itemTitle: { fontSize: 14, fontWeight: '600', flexShrink: 1, letterSpacing: -0.2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  itemMessage: { fontSize: 13, marginTop: 4, lineHeight: 18 },
  itemTime: { fontSize: 11, marginTop: 6, fontWeight: '500' },
  footer: { paddingVertical: 16 },
  emptyCard: {
    alignItems: 'center',
    marginTop: 40,
    padding: 32,
    borderRadius: 24,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: { fontSize: 17, fontWeight: '700', letterSpacing: -0.3 },
  emptySub: { fontSize: 13, textAlign: 'center', marginTop: 8, lineHeight: 19 },
});
