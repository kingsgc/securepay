// app/dashboard/history.tsx
// Transaction history — mirrors user/wallet.php activity section.
// Shows deposits, payouts, fees with status badges and +/- coloring.

import React, { useEffect, useState, useContext, useCallback } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator, RefreshControl } from 'react-native';
import { ArrowDownLeft, ArrowUpRight, Receipt, CheckCircle2, Clock, XCircle } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthContext } from '../../lib/AuthContext';
import { API_BASE } from '../../lib/config';
import { useTheme, palette } from '../../lib/theme';
import { ScreenBackground } from '../../lib/components/ScreenBackground';
import { AppHeader } from '../../lib/components/AppHeader';
import { GlassCard } from '../../lib/components/GlassCard';

type Transaction = {
  id: number;
  type: string;
  amount: string | number;
  status?: string;
  description?: string;
  created_at: string;
};

const STATUS_STYLES: Record<string, { bg: string; fg: string }> = {
  successful: { bg: 'rgba(16, 185, 129, 0.16)', fg: '#10b981' },
  pending: { bg: 'rgba(245, 158, 11, 0.16)', fg: '#f59e0b' },
  failed: { bg: 'rgba(239, 68, 68, 0.16)', fg: '#ef4444' },
  processing: { bg: 'rgba(59, 130, 246, 0.16)', fg: '#3b82f6' },
};

export default function HistoryScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { token } = useContext(AuthContext);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/wallet/history.php`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      });
      const res2 = await res.json();
      const payload = res2.data ?? {};
      if (res2.success) {
        // Combine wallet transactions and ledger transactions
        const txns: Transaction[] = [];
        if (Array.isArray(payload.transactions)) {
          txns.push(...payload.transactions);
        }
        if (Array.isArray(payload.withdrawals)) {
          for (const w of payload.withdrawals) {
            txns.push({
              id: w.id ?? Math.random(),
              type: 'withdrawal',
              amount: w.amount,
              status: w.status,
              description: `${w.bank_name ?? ''} · ${w.account_number ?? ''}`,
              created_at: w.created_at,
            });
          }
        }
        // Sort by date descending
        txns.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        setTransactions(txns);
      }
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchData();
  }, [fetchData]);

  const naira = (n: number | string) => {
    const num = typeof n === 'string' ? parseFloat(n) : n;
    if (isNaN(num)) return '₦0.00';
    return '₦' + num.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  return (
    <ScreenBackground>
      <AppHeader
        title="Transaction History"
        subtitle="Wallet & Payout Activity"
        showBack={true}
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : transactions.length === 0 ? (
        <View style={[styles.emptyContainer, { paddingBottom: insets.bottom + 40 }]}>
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
              <Receipt size={32} color={theme.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
            </View>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>No transactions yet</Text>
            <Text style={[styles.emptySub, { color: theme.muted }]}>
              All incoming deposits, deal payments, and withdrawals will be recorded here.
            </Text>
          </GlassCard>
        </View>
      ) : (
        <FlatList
          data={transactions}
          keyExtractor={(item) => `${item.type}-${item.id}`}
          contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 40 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.primary}
              colors={[theme.primary]}
            />
          }
          renderItem={({ item }) => {
            const type = item.type ?? 'transaction';
            const isOut = ['payout', 'fee', 'withdrawal'].includes(type);
            const status = item.status ?? 'pending';
            const statusStyle = STATUS_STYLES[status] ?? STATUS_STYLES.pending;

            return (
              <GlassCard style={styles.itemCard}>
                <View style={styles.itemLeft}>
                  <View
                    style={[
                      styles.typeBadge,
                      {
                        backgroundColor: isOut
                          ? (theme.isDark ? 'rgba(239, 68, 68, 0.16)' : 'rgba(220, 38, 38, 0.10)')
                          : (theme.isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(5, 150, 105, 0.10)'),
                      },
                    ]}
                  >
                    {isOut ? (
                      <ArrowUpRight
                        size={20}
                        color={theme.danger}
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ) : (
                      <ArrowDownLeft
                        size={20}
                        color={theme.success}
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.itemType, { color: theme.text }]}>
                      {type.replace(/_/g, ' ')}
                    </Text>
                    {item.description ? (
                      <Text style={[styles.itemDesc, { color: theme.muted }]} numberOfLines={1}>
                        {item.description}
                      </Text>
                    ) : null}
                    <Text style={[styles.itemDate, { color: theme.placeholder }]}>
                      {item.created_at}
                    </Text>
                  </View>
                </View>

                <View style={styles.itemRight}>
                  <Text
                    style={[
                      styles.itemAmount,
                      { color: isOut ? theme.danger : theme.success },
                    ]}
                  >
                    {isOut ? '-' : '+'}{naira(item.amount)}
                  </Text>
                  <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
                    <Text style={[styles.statusText, { color: statusStyle.fg }]}>
                      {status}
                    </Text>
                  </View>
                </View>
              </GlassCard>
            );
          }}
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
    gap: 12,
  },
  itemCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 18,
  },
  itemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  typeBadge: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemType: {
    fontSize: 15,
    fontWeight: '700',
    textTransform: 'capitalize',
    letterSpacing: -0.2,
  },
  itemDesc: {
    fontSize: 12,
    marginTop: 2,
    fontWeight: '500',
  },
  itemDate: {
    fontSize: 11,
    marginTop: 4,
  },
  itemRight: {
    alignItems: 'flex-end',
    gap: 6,
  },
  itemAmount: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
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
});
