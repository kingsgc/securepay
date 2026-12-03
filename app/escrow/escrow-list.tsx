import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useContext } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ShieldCheck,
  Plus,
  ArrowRight,
  Shield,
  Clock,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Search,
  Sparkles,
  ArrowUpRight,
  ArrowDownLeft,
} from 'lucide-react-native';
import { AuthContext } from '../../lib/AuthContext';
import { EscrowService } from '../../lib/EscrowService';
import { useTheme, palette } from '../../lib/theme';
import { ScreenBackground } from '../../lib/components/ScreenBackground';
import { AppHeader } from '../../lib/components/AppHeader';
import { GlassCard } from '../../lib/components/GlassCard';

type Role = 'all' | 'buyer' | 'seller';
type Status = 'created' | 'funded' | 'delivered' | 'disputed' | 'completed' | 'in_progress';

const STATUS_LABELS: Record<Status, string> = {
  created: 'Created',
  in_progress: 'In Progress',
  funded: 'Funded',
  delivered: 'Delivered',
  disputed: 'Disputed',
  completed: 'Completed',
};

const STATUS_COLOR: Record<Status, string> = {
  created: '#94a3b8',
  in_progress: '#3b82f6',
  funded: '#10b981',
  delivered: '#06b6d4',
  disputed: '#ef4444',
  completed: '#8b5cf6',
};

interface Deal {
  id: number;
  deal_code: string;
  title: string;
  description: string | null;
  amount: number;
  total_amount: number;
  status: Status;
  is_buyer: boolean;
  is_seller: boolean;
  buyer: { full_name: string; trust_badge: boolean };
  seller: { full_name: string; trust_badge: boolean };
  created_at: string;
  funded_at?: string | null;
}

const naira = (n: number) =>
  '₦' + n.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function EscrowListScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { token } = useContext(AuthContext);
  const [role, setRole] = useState<Role>('all');
  const [status, setStatus] = useState<Status | ''>('');
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchDeals = useCallback(async (forceRole = role, forceStatus = status) => {
    setLoading(true);
    try {
      const data = await EscrowService.listDeals({ role: forceRole, status: forceStatus || undefined });
      setDeals(data.deals as Deal[]);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [role, status]);

  useEffect(() => {
    if (!token) {
      router.replace('/login');
      return;
    }
    fetchDeals();
  }, [token, fetchDeals]);

  // Refresh each time the screen gains focus.
  useFocusEffect(
    useCallback(() => {
      if (token) fetchDeals();
    }, [token, fetchDeals])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchDeals();
  }, [fetchDeals]);

  const renderDeal = ({ item }: { item: Deal }) => {
    const isRelevant =
      role === 'all'
        ? true
        : role === 'buyer'
        ? item.is_buyer
        : item.is_seller;

    if (!isRelevant) return null;

    const myRole = item.is_buyer ? 'buyer' : 'seller';
    const statusColor = STATUS_COLOR[item.status] ?? theme.primary;

    return (
      <GlassCard
        style={styles.dealCard}
        onPress={() => router.push(`/escrow/${item.id}`)}
        disabled={loading}
      >
        <View style={styles.cardTop}>
          <View style={styles.codeRow}>
            <ShieldCheck size={14} color={theme.primary} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
            <Text style={[styles.code, { color: theme.muted }]}>{item.deal_code}</Text>
          </View>

          <View
            style={[
              styles.badge,
              {
                backgroundColor: `${statusColor}22`,
                borderColor: statusColor,
              },
            ]}
          >
            <Text style={[styles.badgeText, { color: statusColor }]}>
              {STATUS_LABELS[item.status] ?? item.status}
            </Text>
          </View>
        </View>

        <Text style={[styles.dealTitle, { color: theme.text }]} numberOfLines={1}>
          {item.title}
        </Text>

        {item.description ? (
          <Text
            style={[styles.desc, { color: theme.muted }]}
            numberOfLines={2}
          >
            {item.description}
          </Text>
        ) : null}

        <View style={styles.amountRow}>
          <View
            style={[
              styles.pill,
              {
                backgroundColor: item.is_buyer
                  ? (theme.isDark ? 'rgba(59, 130, 246, 0.16)' : 'rgba(37, 99, 235, 0.10)')
                  : (theme.isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(5, 150, 105, 0.10)'),
                borderColor: item.is_buyer ? theme.primary : theme.success,
              },
            ]}
          >
            {item.is_buyer ? (
              <ArrowUpRight size={13} color={theme.primary} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            ) : (
              <ArrowDownLeft size={13} color={theme.success} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            )}
            <Text style={[styles.pillValue, { color: item.is_buyer ? theme.primary : theme.success }]}>
              {myRole === 'buyer' ? 'Buyer' : 'Seller'}
            </Text>
          </View>

          <Text style={[styles.amount, { color: theme.text }]}>
            {naira(item.total_amount)}
          </Text>
        </View>

        <View style={[styles.metaDivider, { backgroundColor: theme.borderSubtle }]} />

        <View style={styles.meta}>
          <Text style={[styles.metaText, { color: theme.muted }]} numberOfLines={1}>
            {item.buyer.full_name} ↔ {item.seller.full_name}
          </Text>
          <Text style={[styles.metaDate, { color: theme.placeholder }]}>
            {new Date(item.created_at).toLocaleDateString()}
          </Text>
        </View>
      </GlassCard>
    );
  };

  return (
    <ScreenBackground>
      <AppHeader
        title="Escrow Deals"
        subtitle="Manage and track active contracts"
        showBack={false}
      />

      <View style={styles.screen}>
        {/* Role & Status Filter Toolbar */}
        <View style={styles.toolbar}>
          {/* Role Segment */}
          <GlassCard style={styles.roleRow}>
            {(['all', 'buyer', 'seller'] as Role[]).map((r) => (
              <TouchableOpacity
                key={r}
                style={[
                  styles.roleChip,
                  role === r && {
                    backgroundColor: theme.primary,
                  },
                ]}
                onPress={() => setRole(r)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.roleText,
                    {
                      color: role === r ? '#ffffff' : theme.muted,
                      fontWeight: role === r ? '700' : '600',
                    },
                  ]}
                >
                  {r === 'all' ? 'All' : r === 'buyer' ? 'As Buyer' : 'As Seller'}
                </Text>
              </TouchableOpacity>
            ))}
          </GlassCard>

          {/* Status Horizontal Pills */}
          <FlatList
            horizontal
            data={['', 'created', 'funded', 'delivered', 'disputed', 'completed'] as Status[]}
            keyExtractor={(s) => s || 'all-status'}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.statusChipsContainer}
            renderItem={({ item }) => {
              const isSelected = status === item;
              return (
                <TouchableOpacity
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: isSelected
                        ? (theme.isDark ? 'rgba(59, 130, 246, 0.22)' : 'rgba(37, 99, 235, 0.12)')
                        : theme.surface,
                      borderColor: isSelected ? theme.primary : theme.borderSubtle,
                    },
                  ]}
                  onPress={() => setStatus(item)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.filterText,
                      {
                        color: isSelected ? theme.primary : theme.muted,
                        fontWeight: isSelected ? '700' : '500',
                      },
                    ]}
                  >
                    {item ? STATUS_LABELS[item] : 'All Status'}
                  </Text>
                </TouchableOpacity>
              );
            }}
          />
        </View>

        {loading && deals.length === 0 ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={theme.primary} />
          </View>
        ) : (
          <FlatList
            data={deals}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderDeal}
            contentContainerStyle={[
              styles.list,
              { paddingBottom: insets.bottom + 90 },
            ]}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={theme.primary}
                colors={[theme.primary]}
              />
            }
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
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
                    <Shield size={32} color={theme.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                  </View>
                  <Text style={[styles.emptyTitle, { color: theme.text }]}>No escrow deals found</Text>
                  <Text style={[styles.emptySub, { color: theme.muted }]}>
                    Create a new escrow transaction to buy or sell safely with full fund protection.
                  </Text>
                  <TouchableOpacity
                    onPress={() => router.push('/escrow/new')}
                    style={[styles.emptyCreateBtn, { backgroundColor: theme.primary }]}
                    activeOpacity={0.85}
                  >
                    <Plus size={16} color="#ffffff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                    <Text style={styles.emptyCreateBtnText}>Create New Deal</Text>
                  </TouchableOpacity>
                </GlassCard>
              </View>
            }
          />
        )}

        {/* Floating Action Button */}
        <TouchableOpacity
          style={[styles.fabWrapper, { bottom: insets.bottom + 84 }]}
          onPress={() => router.push('/escrow/new')}
          activeOpacity={0.85}
        >
          <LinearGradient
            colors={palette.primaryGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.fab}
          >
            <Plus size={18} color="#ffffff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
            <Text style={styles.fabText}>New Deal</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  toolbar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 6,
  },
  roleRow: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 3,
    marginBottom: 12,
  },
  roleChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleText: {
    fontSize: 13,
    letterSpacing: -0.2,
  },
  statusChipsContainer: {
    gap: 8,
    paddingBottom: 6,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 12,
    letterSpacing: -0.1,
  },
  list: {
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 12,
  },
  dealCard: {
    padding: 16,
    borderRadius: 20,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  code: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  dealTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.3,
    marginTop: 10,
  },
  desc: {
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  amountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    gap: 4,
  },
  pillValue: {
    fontSize: 12,
    fontWeight: '700',
  },
  amount: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  metaDivider: {
    height: 1,
    marginVertical: 12,
  },
  meta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaText: {
    fontSize: 12,
    fontWeight: '500',
    flex: 1,
  },
  metaDate: {
    fontSize: 11,
    marginLeft: 8,
  },
  emptyWrap: {
    paddingTop: 30,
    alignItems: 'center',
  },
  emptyCard: {
    alignItems: 'center',
    padding: 32,
    borderRadius: 24,
    width: '100%',
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 19,
  },
  emptyCreateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 20,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
  },
  emptyCreateBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  fabWrapper: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    shadowColor: '#2563eb',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  fab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 999,
    gap: 6,
  },
  fabText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
});
