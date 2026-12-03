// app/dashboard/fund.tsx
// Fund Your Wallet — Instant Online (Paystack Checkout) & Dedicated Virtual Account (Bank Transfer)

import React, { useCallback, useContext, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Building2,
  CreditCard,
  Copy,
  Check,
  Zap,
  Lock,
  Sparkles,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react-native';
import { AuthContext } from '../../lib/AuthContext';
import { useTheme, palette } from '../../lib/theme';
import { DepositService, type VirtualAccount } from '../../lib/api';
import { ScreenBackground } from '../../lib/components/ScreenBackground';
import { AppHeader } from '../../lib/components/AppHeader';
import { GlassCard } from '../../lib/components/GlassCard';

const PRESET_AMOUNTS = [2000, 5000, 10000, 20000, 50000, 100000];

const naira = (n: number) =>
  '₦' + n.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function FundWalletScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { token, user, refreshUser } = useContext(AuthContext);

  const [activeTab, setActiveTab] = useState<'card' | 'transfer'>('transfer');
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);

  // Virtual Account state
  const [virtualAcc, setVirtualAcc] = useState<VirtualAccount | null>(null);
  const [vaLoading, setVaLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  // Load dedicated virtual account on mount
  useEffect(() => {
    if (!token) return;
    setVaLoading(true);
    DepositService.getVirtualAccount(token)
      .then((res) => {
        if (res?.virtual_account) {
          setVirtualAcc(res.virtual_account);
        }
      })
      .catch((err) => {
        console.warn('Could not load virtual account', err);
      })
      .finally(() => setVaLoading(false));
  }, [token]);

  const copyToClipboard = async (text: string) => {
    await Clipboard.setStringAsync(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handlePaystackDeposit = async () => {
    const numAmount = parseFloat(amount);
    if (!numAmount || numAmount < 500) {
      Alert.alert('Invalid amount', 'Minimum deposit amount is ₦500.00');
      return;
    }
    if (numAmount > 500000) {
      Alert.alert('Invalid amount', 'Maximum deposit amount is ₦500,000.00');
      return;
    }

    setLoading(true);
    try {
      const res = await DepositService.initialize(token, { amount: numAmount });
      if (res.checkout_url) {
        // Open browser for payment
        await WebBrowser.openAuthSessionAsync(res.checkout_url, 'securepay://deposit');
        
        // Confirm deposit upon return
        try {
          const confirmRes = await DepositService.confirm(token, res.reference);
          if (token) await refreshUser(token);
          Alert.alert(
            'Deposit Processed',
            `Deposit reference ${confirmRes.reference} status: ${confirmRes.status}.\nYour wallet has been updated.`,
            [{ text: 'OK', onPress: () => router.push('/dashboard/home') }]
          );
        } catch {
          // Webhook might process it; prompt user to check dashboard
          if (token) await refreshUser(token);
          Alert.alert(
            'Payment Submitted',
            'Your payment is being verified. Your wallet balance will reflect shortly.',
            [{ text: 'OK', onPress: () => router.push('/dashboard/home') }]
          );
        }
      }
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Could not initialize payment.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenBackground>
      <AppHeader
        title="Fund Wallet"
        subtitle="Add funds to your balance"
        showBack={true}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + 40 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Current Balance Glass Card */}
          <GlassCard style={styles.balanceCard}>
            <View style={styles.balanceTopRow}>
              <Sparkles size={14} color={theme.primary} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
              <Text style={[styles.balanceLabel, { color: theme.muted }]}>Current Wallet Balance</Text>
            </View>
            <Text style={[styles.balanceValue, { color: theme.text }]}>
              {naira(Number(user?.wallet_balance ?? 0))}
            </Text>
          </GlassCard>

          {/* Segmented Glass Switcher Tabs */}
          <GlassCard style={styles.tabBar}>
            <TouchableOpacity
              style={[
                styles.tab,
                activeTab === 'transfer' && {
                  backgroundColor: theme.primary,
                },
              ]}
              onPress={() => setActiveTab('transfer')}
              activeOpacity={0.8}
            >
              <Building2
                size={16}
                color={activeTab === 'transfer' ? '#ffffff' : theme.muted}
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ marginRight: 6 }}
              />
              <Text
                style={[
                  styles.tabText,
                  { color: activeTab === 'transfer' ? '#ffffff' : theme.text },
                ]}
              >
                Bank Transfer
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.tab,
                activeTab === 'card' && {
                  backgroundColor: theme.primary,
                },
              ]}
              onPress={() => setActiveTab('card')}
              activeOpacity={0.8}
            >
              <CreditCard
                size={16}
                color={activeTab === 'card' ? '#ffffff' : theme.muted}
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ marginRight: 6 }}
              />
              <Text
                style={[
                  styles.tabText,
                  { color: activeTab === 'card' ? '#ffffff' : theme.text },
                ]}
              >
                Card / Online
              </Text>
            </TouchableOpacity>
          </GlassCard>

          {/* TAB 1: BANK TRANSFER (DEDICATED VIRTUAL ACCOUNT) */}
          {activeTab === 'transfer' && (
            <View style={styles.tabContent}>
              {vaLoading ? (
                <GlassCard style={styles.loadingBox}>
                  <ActivityIndicator size="large" color={theme.primary} />
                  <Text style={[styles.loadingText, { color: theme.muted }]}>
                    Loading dedicated virtual account…
                  </Text>
                </GlassCard>
              ) : virtualAcc ? (
                <GlassCard elevated style={styles.vaCard}>
                  <View style={styles.vaHeader}>
                    <View style={styles.tagBadge}>
                      <Zap size={13} color={theme.primary} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                      <Text style={[styles.vaTag, { color: theme.primary }]}>PERMANENT TOP-UP ACCOUNT</Text>
                    </View>
                    <Text style={[styles.vaDesc, { color: theme.muted }]}>
                      Transfer money directly to this dedicated account number from any banking app or USSD code.
                    </Text>
                  </View>

                  <View style={[styles.divider, { backgroundColor: theme.borderSubtle }]} />

                  <View style={styles.vaRow}>
                    <Text style={[styles.vaLabel, { color: theme.muted }]}>Bank Name</Text>
                    <Text style={[styles.vaValue, { color: theme.text }]}>{virtualAcc.bank_name}</Text>
                  </View>

                  <View style={styles.vaRow}>
                    <Text style={[styles.vaLabel, { color: theme.muted }]}>Account Number</Text>
                    <View style={styles.accountNumberRow}>
                      <Text style={[styles.accountNumberText, { color: theme.primary }]}>
                        {virtualAcc.account_number}
                      </Text>
                      <TouchableOpacity
                        style={[
                          styles.copyBtn,
                          {
                            backgroundColor: theme.isDark
                              ? 'rgba(59, 130, 246, 0.22)'
                              : 'rgba(37, 99, 235, 0.14)',
                            borderColor: theme.primary,
                          },
                        ]}
                        onPress={() => copyToClipboard(virtualAcc.account_number)}
                        activeOpacity={0.7}
                      >
                        {copied ? (
                          <Check size={14} color={theme.success} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                        ) : (
                          <Copy size={14} color={theme.primary} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                        )}
                        <Text style={[styles.copyBtnText, { color: copied ? theme.success : theme.primary }]}>
                          {copied ? 'Copied' : 'Copy'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={styles.vaRow}>
                    <Text style={[styles.vaLabel, { color: theme.muted }]}>Account Name</Text>
                    <Text style={[styles.vaValue, { color: theme.text }]}>{virtualAcc.account_name}</Text>
                  </View>

                  <View
                    style={[
                      styles.infoBanner,
                      {
                        backgroundColor: theme.isDark
                          ? 'rgba(59, 130, 246, 0.12)'
                          : 'rgba(37, 99, 235, 0.08)',
                        borderColor: theme.isDark
                          ? 'rgba(59, 130, 246, 0.25)'
                          : 'rgba(37, 99, 235, 0.18)',
                      },
                    ]}
                  >
                    <ShieldCheck size={16} color={theme.primary} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                    <Text style={[styles.infoText, { color: theme.primary }]}>
                      Transfers are credited to your SecurePay balance automatically within 60 seconds.
                    </Text>
                  </View>
                </GlassCard>
              ) : (
                <GlassCard style={styles.emptyBox}>
                  <Text style={[styles.emptyTitle, { color: theme.text }]}>Dedicated Account Unavailable</Text>
                  <Text style={[styles.emptyDesc, { color: theme.muted }]}>
                    Please use the Card / Online method or contact platform support.
                  </Text>
                </GlassCard>
              )}
            </View>
          )}

          {/* TAB 2: CARD / ONLINE CHECKOUT */}
          {activeTab === 'card' && (
            <View style={styles.tabContent}>
              <GlassCard style={styles.formCard}>
                <Text style={[styles.inputLabel, { color: theme.text }]}>Enter Amount (₦)</Text>
                <TextInput
                  style={[
                    styles.amountInput,
                    {
                      borderColor: theme.border,
                      backgroundColor: theme.inputBg,
                      color: theme.text,
                    },
                  ]}
                  placeholder="e.g. 10,000"
                  placeholderTextColor={theme.placeholder}
                  keyboardType="numeric"
                  value={amount}
                  onChangeText={(t) => setAmount(t.replace(/[^0-9]/g, ''))}
                />

                {/* Presets */}
                <Text style={[styles.presetLabel, { color: theme.muted }]}>Quick Amount Presets</Text>
                <View style={styles.presetGrid}>
                  {PRESET_AMOUNTS.map((p) => (
                    <TouchableOpacity
                      key={p}
                      style={[
                        styles.presetBtn,
                        {
                          backgroundColor: amount === String(p)
                            ? (theme.isDark ? 'rgba(59, 130, 246, 0.22)' : 'rgba(37, 99, 235, 0.12)')
                            : theme.surface,
                          borderColor: amount === String(p) ? theme.primary : theme.borderSubtle,
                        },
                      ]}
                      onPress={() => setAmount(String(p))}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.presetText,
                          { color: amount === String(p) ? theme.primary : theme.text },
                        ]}
                      >
                        ₦{p.toLocaleString()}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handlePaystackDeposit}
                  disabled={loading}
                  style={{ marginTop: 8 }}
                >
                  <LinearGradient
                    colors={palette.primaryGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.payBtn}
                  >
                    {loading ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : (
                      <>
                        <Text style={styles.payBtnText}>
                          Proceed to Pay {amount ? naira(parseFloat(amount) || 0) : ''}
                        </Text>
                        <ArrowRight size={17} color="#ffffff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                      </>
                    )}
                  </LinearGradient>
                </TouchableOpacity>

                <View style={styles.securityBadgeRow}>
                  <Lock size={13} color={theme.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                  <Text style={[styles.securityBadge, { color: theme.muted }]}>
                    Secured 256-bit encrypted checkout via Paystack Gateway.
                  </Text>
                </View>
              </GlassCard>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 16 },

  balanceCard: {
    padding: 18,
    borderRadius: 20,
    marginBottom: 18,
  },
  balanceTopRow: {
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
  balanceValue: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.6,
    marginTop: 6,
  },

  tabBar: {
    flexDirection: 'row',
    borderRadius: 16,
    padding: 4,
    marginBottom: 20,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
  },

  tabContent: { marginTop: 2 },

  loadingBox: {
    padding: 40,
    borderRadius: 20,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: '500',
  },

  vaCard: {
    borderRadius: 22,
    padding: 20,
  },
  vaHeader: {
    marginBottom: 12,
  },
  tagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 6,
  },
  vaTag: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  vaDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  divider: {
    height: 1,
    marginVertical: 14,
  },
  vaRow: {
    marginBottom: 14,
  },
  vaLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  vaValue: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  accountNumberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  accountNumberText: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  copyBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },

  emptyBox: {
    padding: 28,
    borderRadius: 20,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 6,
  },
  emptyDesc: {
    fontSize: 13,
    textAlign: 'center',
  },

  formCard: {
    padding: 20,
    borderRadius: 22,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  amountInput: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 18,
  },
  presetLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 10,
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  presetBtn: {
    width: '31%',
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetText: {
    fontSize: 13,
    fontWeight: '700',
  },
  payBtn: {
    flexDirection: 'row',
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#2563eb',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  payBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  securityBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 14,
  },
  securityBadge: {
    fontSize: 11,
    fontWeight: '500',
  },
});
