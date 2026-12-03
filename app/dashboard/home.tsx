// app/dashboard/home.tsx
// Live dashboard: wallet balance + deal stats from /auth/profile.php,
// refreshes on focus and on pull-to-refresh.

import React, { useCallback, useContext, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Platform,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Bell,
  Eye,
  EyeOff,
  Plus,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  AlertTriangle,
  FilePlus2,
  Handshake,
  Fingerprint,
  ShieldCheck,
  Sparkles,
} from 'lucide-react-native';
import { AuthContext } from '../../lib/AuthContext';
import { useUnreadCount } from '../../lib/components/NotificationPoller';
import { useTheme, palette } from '../../lib/theme';
import { ScreenBackground } from '../../lib/components/ScreenBackground';
import { GlassCard } from '../../lib/components/GlassCard';

const naira = (n: number) =>
  '₦' + n.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function DashboardHome() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { token, user, stats, refreshUser } = useContext(AuthContext);
  const { unreadCount } = useUnreadCount();
  const router = useRouter();

  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(true);

  const load = useCallback(
    async (showSpinner: boolean) => {
      if (!token) return;
      if (showSpinner) setBusy(true);
      await refreshUser(token);
      setBusy(false);
    },
    [token, refreshUser],
  );

  // Refresh every time the tab gains focus.
  useFocusEffect(
    useCallback(() => {
      load(true);
    }, [load]),
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    load(false).finally(() => setRefreshing(false));
  }, [load]);

  const balance = Number(user?.wallet_balance ?? 0);
  const escrow = Number(user?.escrow_amount ?? 0);

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  })();

  const firstName = (user?.full_name ?? '').split(' ')[0] || 'there';

  const statTiles = [
    {
      label: 'Active',
      value: stats?.active_deals ?? 0,
      color: theme.primary,
      icon: Clock,
      href: '/dashboard/escrow',
    },
    {
      label: 'Completed',
      value: stats?.completed_deals ?? 0,
      color: theme.success,
      icon: CheckCircle2,
      href: '/dashboard/escrow',
    },
    {
      label: 'Disputed',
      value: stats?.disputed_deals ?? 0,
      color: theme.danger,
      icon: AlertTriangle,
      href: '/dashboard/escrow',
    },
  ];

  const [showBalance, setShowBalance] = useState(true);

  return (
    <ScreenBackground>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + (Platform.OS === 'ios' ? 8 : 16),
            paddingBottom: insets.bottom + 96,
          },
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
      >
        {/* Top App Bar */}
        <View style={styles.topRow}>
          <View style={{ flex: 1 }}>
            <View style={styles.nameRow}>
              <Text style={[styles.greeting, { color: theme.muted }]}>{greeting},</Text>
              {user?.trust_badge && (
                <View
                  style={[
                    styles.trustPill,
                    {
                      backgroundColor: theme.isDark
                        ? 'rgba(16, 185, 129, 0.18)'
                        : 'rgba(5, 150, 105, 0.12)',
                      borderColor: theme.isDark
                        ? 'rgba(16, 185, 129, 0.35)'
                        : 'rgba(5, 150, 105, 0.25)',
                    },
                  ]}
                >
                  <ShieldCheck
                    size={13}
                    color={theme.success}
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ marginRight: 4 }}
                  />
                  <Text style={[styles.trustPillText, { color: theme.success }]}>Verified</Text>
                </View>
              )}
            </View>
            <Text style={[styles.name, { color: theme.text }]}>{firstName}</Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.7}
            style={[
              styles.bellButton,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
            onPress={() => router.push('/dashboard/notifications')}
            accessibilityLabel="Notifications"
          >
            <Bell
              size={20}
              color={theme.text}
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {unreadCount > 0 && (
              <View style={[styles.badge, { backgroundColor: theme.danger }]}>
                <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {busy && !user ? (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color={theme.primary} />
          </View>
        ) : (
          <>
            {/* Hero Glassmorphic Balance Card */}
            <GlassCard elevated style={styles.balanceCardWrapper}>
              <LinearGradient
                colors={
                  theme.isDark
                    ? ['rgba(37, 99, 235, 0.25)', 'rgba(79, 70, 229, 0.15)', 'rgba(15, 23, 42, 0.70)']
                    : ['rgba(37, 99, 235, 0.14)', 'rgba(79, 70, 229, 0.08)', 'rgba(255, 255, 255, 0.85)']
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.balanceGradient}
              >
                <View style={styles.balanceHeader}>
                  <View style={styles.balanceHeaderLeft}>
                    <Sparkles
                      size={14}
                      color={theme.primary}
                      strokeWidth={1.8}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <Text style={[styles.balanceLabel, { color: theme.muted }]}>
                      Total Available Balance
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setShowBalance(!showBalance)}
                    style={[
                      styles.eyeBtn,
                      {
                        backgroundColor: theme.isDark
                          ? 'rgba(255, 255, 255, 0.08)'
                          : 'rgba(15, 23, 42, 0.05)',
                      },
                    ]}
                    activeOpacity={0.7}
                  >
                    {showBalance ? (
                      <Eye
                        size={16}
                        color={theme.textSecondary}
                        strokeWidth={1.8}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ) : (
                      <EyeOff
                        size={16}
                        color={theme.muted}
                        strokeWidth={1.8}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                  </TouchableOpacity>
                </View>

                  <Text style={[styles.balanceValue, { color: theme.text }]}>
                    {showBalance ? naira(balance) : '₦ ••••••••'}
                  </Text>
                  {showBalance && (
                    <>
                      <Text style={[styles.balanceLabel, { color: theme.muted, marginTop: 8 }]}>
                        Escrow Balance
                      </Text>
                      <Text style={[styles.balanceValue, { color: theme.text, fontSize: 20 }]}>
                        {naira(escrow)}
                      </Text>
                    </>
                  )}

                <View style={styles.balanceActions}>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={styles.actionBtnFlex}
                    onPress={() => router.push('/dashboard/fund')}
                  >
                    <LinearGradient
                      colors={palette.primaryGradient}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.balancePrimaryBtn}
                    >
                      <Plus
                        size={17}
                        color="#ffffff"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <Text style={styles.balanceBtnText}>Fund Wallet</Text>
                    </LinearGradient>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={[
                      styles.balanceSecondaryBtn,
                      {
                        backgroundColor: theme.isDark
                          ? 'rgba(255, 255, 255, 0.08)'
                          : 'rgba(15, 23, 42, 0.06)',
                        borderColor: theme.borderSubtle,
                      },
                    ]}
                    onPress={() => router.push('/dashboard/withdraw')}
                  >
                    <ArrowUpRight
                      size={17}
                      color={theme.text}
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <Text style={[styles.balanceBtnText, { color: theme.text }]}>Withdraw</Text>
                  </TouchableOpacity>
                </View>
              </LinearGradient>
            </GlassCard>

            {/* Deal Stats Row */}
            <View style={styles.statsRow}>
              {statTiles.map((s) => {
                const IconComponent = s.icon;
                return (
                  <GlassCard
                    key={s.label}
                    style={styles.statTile}
                    onPress={() => router.push(s.href as never)}
                  >
                    <View
                      style={[
                        styles.statIconBadge,
                        {
                          backgroundColor: theme.isDark
                            ? 'rgba(255, 255, 255, 0.06)'
                            : 'rgba(15, 23, 42, 0.04)',
                        },
                      ]}
                    >
                      <IconComponent
                        size={18}
                        color={s.color}
                        strokeWidth={1.8}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </View>
                    <Text style={[styles.statValue, { color: theme.text }]}>{s.value}</Text>
                    <Text style={[styles.statLabel, { color: theme.muted }]}>{s.label}</Text>
                  </GlassCard>
                );
              })}
            </View>

            {/* Escrow & Services Quick Action Grid */}
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Escrow & Services</Text>
            <View style={styles.actionsRow}>
              <GlassCard
                style={styles.actionCard}
                onPress={() => router.push('/escrow/new')}
              >
                <View
                  style={[
                    styles.actionIconCircle,
                    {
                      backgroundColor: theme.isDark
                        ? 'rgba(59, 130, 246, 0.16)'
                        : 'rgba(37, 99, 235, 0.10)',
                    },
                  ]}
                >
                  <FilePlus2
                    size={22}
                    color={theme.primary}
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </View>
                <Text style={[styles.actionTitle, { color: theme.text }]}>New Deal</Text>
                <Text style={[styles.actionSub, { color: theme.muted }]}>Create escrow</Text>
              </GlassCard>

              <GlassCard
                style={styles.actionCard}
                onPress={() => router.push('/escrow/escrow-list')}
              >
                <View
                  style={[
                    styles.actionIconCircle,
                    {
                      backgroundColor: theme.isDark
                        ? 'rgba(16, 185, 129, 0.16)'
                        : 'rgba(5, 150, 105, 0.10)',
                    },
                  ]}
                >
                  <Handshake
                    size={22}
                    color={theme.success}
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </View>
                <Text style={[styles.actionTitle, { color: theme.text }]}>Deals Hub</Text>
                <Text style={[styles.actionSub, { color: theme.muted }]}>All active deals</Text>
              </GlassCard>

              <GlassCard
                style={styles.actionCard}
                onPress={() => router.push('/dashboard/kyc')}
              >
                <View
                  style={[
                    styles.actionIconCircle,
                    {
                      backgroundColor: theme.isDark
                        ? 'rgba(245, 158, 11, 0.16)'
                        : 'rgba(217, 119, 6, 0.10)',
                    },
                  ]}
                >
                  <Fingerprint
                    size={22}
                    color={theme.warning}
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </View>
                <Text style={[styles.actionTitle, { color: theme.text }]}>Verify ID</Text>
                <Text style={[styles.actionSub, { color: theme.muted }]}>Trust ladder</Text>
              </GlassCard>
            </View>

            {/* Escrow Protection Banner */}
            <GlassCard
              style={styles.escrowCard}
              onPress={() => router.push('/escrow/escrow-list')}
            >
              <View style={styles.escrowCardHeader}>
                <View
                  style={[
                    styles.escrowIconBadge,
                    {
                      backgroundColor: theme.isDark
                        ? 'rgba(59, 130, 246, 0.20)'
                        : 'rgba(37, 99, 235, 0.12)',
                    },
                  ]}
                >
                  <ShieldCheck
                    size={20}
                    color={theme.primary}
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.escrowLabel, { color: theme.text }]}>
                    Protected by SecurePay Escrow
                  </Text>
                  <Text style={[styles.escrowSub, { color: theme.muted }]}>
                    Funds remain securely locked in multi-party escrow until buyer confirms delivery inspection.
                  </Text>
                </View>
              </View>
            </GlassCard>
          </>
        )}
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 20 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  greeting: {
    fontSize: 13,
    fontWeight: '500',
  },
  trustPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  trustPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  name: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginTop: 2,
  },
  bellButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
  loaderContainer: {
    paddingVertical: 60,
    alignItems: 'center',
  },

  balanceCardWrapper: {
    marginBottom: 18,
    borderRadius: 24,
  },
  balanceGradient: {
    padding: 22,
    borderRadius: 24,
  },
  balanceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  balanceHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  balanceLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  eyeBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  balanceValue: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.8,
    marginTop: 10,
    marginBottom: 20,
  },
  balanceActions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionBtnFlex: {
    flex: 1,
  },
  balancePrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 14,
    gap: 6,
    shadowColor: '#2563eb',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  balanceSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
    gap: 6,
  },
  balanceBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
    letterSpacing: -0.2,
  },

  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 22,
  },
  statTile: {
    flex: 1,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  statIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },

  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.3,
    marginBottom: 12,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  actionCard: {
    flex: 1,
    borderRadius: 18,
    padding: 14,
  },
  actionIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  actionSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },

  escrowCard: {
    borderRadius: 20,
    padding: 16,
    marginBottom: 20,
  },
  escrowCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  escrowIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  escrowLabel: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  escrowSub: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
});
