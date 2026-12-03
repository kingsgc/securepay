// app/dashboard/withdraw.tsx
// Withdrawal flow mirroring the web portal (user/wallet.php):
//   bank select (searchable) -> account number -> name auto-resolve (Paystack)
//   -> live fee breakdown (fee + margin = net) -> PIN -> submit.

import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Building2,
  Search,
  Check,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Lock,
  Sparkles,
  ChevronDown,
  X,
  KeyRound,
  ShieldCheck,
  ScanFace,
  Fingerprint,
} from 'lucide-react-native';
import { AuthContext } from '../../lib/AuthContext';
import { useTheme, palette } from '../../lib/theme';
import { biometricService, BiometricStatus } from '../../lib/BiometricService';
import {
  WalletService,
  type Bank,
  type WithdrawalSettings,
} from '../../lib/api';
import { ScreenBackground } from '../../lib/components/ScreenBackground';
import { AppHeader } from '../../lib/components/AppHeader';
import { GlassCard } from '../../lib/components/GlassCard';

type Profile = {
  wallet_balance?: number | string;
  pin_enabled?: boolean;
};

const naira = (n: number) =>
  '₦' + n.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const QUICK_AMOUNTS = [5000, 10000, 20000, 50000];

export default function WithdrawScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { token, user } = useContext(AuthContext);

  const profile: Profile = user ?? {};
  const balance = Number(profile.wallet_balance ?? 0);
  const pinEnabled = Boolean(profile.pin_enabled);

  // Settings (fee breakdown)
  const [settings, setSettings] = useState<WithdrawalSettings | null>(null);

  // Form state
  const [amount, setAmount] = useState('');
  const [bankQuery, setBankQuery] = useState('');
  const [bankPickerOpen, setBankPickerOpen] = useState(false);
  const [banks, setBanks] = useState<Bank[]>([]);
  const [selectedBank, setSelectedBank] = useState<Bank | null>(null);
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [resolveState, setResolveState] = useState<'idle' | 'loading' | 'ok' | 'fail'>('idle');

  // Confirm modal
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bioStatus, setBioStatus] = useState<BiometricStatus | null>(null);

  // Load withdrawal settings, bank list, and biometric capability once.
  useEffect(() => {
    biometricService.getStatus().then(setBioStatus);
    if (!token) return;
    WalletService.settings(token)
      .then(setSettings)
      .catch(() => setSettings(null));
    WalletService.banks(token)
      .then((r) => setBanks(r.banks ?? []))
      .catch(() => setBanks([]));
  }, [token]);

  const numAmount = parseFloat(amount) || 0;

  const fee = settings?.withdrawal_fee ?? 0;
  const margin = settings?.withdrawal_margin ?? 0;
  const totalFee = fee + margin;
  const net = Math.max(0, numAmount - totalFee);
  const minAmount = settings?.min_withdrawal_amount ?? 1000;
  const maxAmount = settings?.max_withdrawal_amount ?? 1000000;

  const canSubmit =
    numAmount >= minAmount &&
    numAmount <= maxAmount &&
    numAmount <= balance &&
    selectedBank !== null &&
    accountNumber.length === 10 &&
    resolveState === 'ok';

  // Resolve the account name whenever account number + bank are both valid.
  const resolveAccountName = useCallback(async () => {
    if (!token || !selectedBank || accountNumber.length !== 10) return;
    setResolveState('loading');
    try {
      const res = await WalletService.resolveAccount(token, {
        account_number: accountNumber,
        bank_code: selectedBank.code,
      });
      setAccountName(res.account_name);
      setResolveState('ok');
    } catch {
      setAccountName('');
      setResolveState('fail');
    }
  }, [token, selectedBank, accountNumber]);

  useEffect(() => {
    if (selectedBank && accountNumber.length === 10) {
      resolveAccountName();
    } else {
      setAccountName('');
      setResolveState('idle');
    }
  }, [selectedBank, accountNumber, resolveAccountName]);

  const filteredBanks = useMemo(() => {
    const q = bankQuery.trim().toLowerCase();
    if (!q) return banks.slice(0, 30);
    return banks.filter((b) => b.name.toLowerCase().includes(q)).slice(0, 30);
  }, [banks, bankQuery]);

  const submit = async (overridePin?: string) => {
    if (!token || !selectedBank) return;
    const finalPin = overridePin !== undefined ? overridePin : pin;
    if (pinEnabled && finalPin.length !== 4) {
      Alert.alert('PIN required', 'Enter your 4-digit transaction PIN.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await WalletService.withdraw(token, {
        amount: numAmount,
        bank_name: selectedBank.name,
        bank_code: selectedBank.code,
        account_number: accountNumber,
        account_name: accountName,
        pin: pinEnabled ? finalPin : undefined,
      });
      // Save valid transaction PIN to keychain for subsequent one-touch biometric authorization
      if (finalPin && finalPin.length === 4) {
        await biometricService.saveSecureTransactionPin(finalPin);
      }
      setConfirmOpen(false);
      setPin('');
      Alert.alert(
        'Withdrawal submitted',
        `Ref: ${result.withdrawal.reference}\nYou will receive ${naira(result.withdrawal.net_amount)} in ${result.withdrawal.account_name}.`,
        [{ text: 'OK', onPress: () => router.push('/dashboard/home') }],
      );
    } catch (e) {
      Alert.alert('Withdrawal failed', e instanceof Error ? e.message : String(e));
    } finally {
      setSubmitting(false);
    }
  };

  const handleBiometricAuthorize = async () => {
    if (!bioStatus?.available) return;
    const securePin = await biometricService.getSecureTransactionPin();
    const pinToUse = pin.length === 4 ? pin : securePin;

    if (!pinToUse && pinEnabled) {
      Alert.alert(
        'Setup Biometric PIN',
        `Please enter your 4-digit Transaction PIN once in the field below so it can be securely linked with ${
          bioStatus.biometricType === 'Face ID' ? 'Face ID' : 'Fingerprint'
        }.`
      );
      return;
    }

    const bioLabel = bioStatus.biometricType === 'Face ID' ? 'Face ID' : 'Fingerprint';
    const ok = await biometricService.promptBiometric(
      `Authorize withdrawal of ${naira(net)} via ${bioLabel}`
    );
    if (ok) {
      await submit(pinToUse || undefined);
    }
  };

  // ---------- Bank picker modal ----------
  const renderBankPicker = () => (
    <Modal visible={bankPickerOpen} animationType="slide" transparent>
      <View style={styles.pickerOverlay}>
        <View style={[styles.pickerSheet, { backgroundColor: theme.surfaceElevated, borderColor: theme.border }]}>
          <View style={styles.pickerHead}>
            <Text style={[styles.pickerTitle, { color: theme.text }]}>Select Bank</Text>
            <TouchableOpacity onPress={() => setBankPickerOpen(false)} style={styles.pickerCloseBtn}>
              <X size={20} color={theme.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
            </TouchableOpacity>
          </View>

          <View style={[styles.pickerSearchBox, { backgroundColor: theme.inputBg, borderColor: theme.border }]}>
            <Search size={18} color={theme.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
            <TextInput
              style={[styles.pickerSearchInput, { color: theme.text }]}
              placeholder="Search banks…"
              placeholderTextColor={theme.placeholder}
              value={bankQuery}
              onChangeText={setBankQuery}
            />
          </View>

          <FlatList
            data={filteredBanks}
            keyExtractor={(item) => item.code}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.bankRow,
                  { borderBottomColor: theme.borderSubtle },
                  selectedBank?.code === item.code && {
                    backgroundColor: theme.isDark ? 'rgba(59, 130, 246, 0.15)' : 'rgba(37, 99, 235, 0.08)',
                  },
                ]}
                onPress={() => {
                  setSelectedBank(item);
                  setBankPickerOpen(false);
                  setBankQuery('');
                }}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.bankName,
                    { color: theme.text },
                    selectedBank?.code === item.code && { color: theme.primary, fontWeight: '700' },
                  ]}
                >
                  {item.name}
                </Text>
                {selectedBank?.code === item.code && (
                  <Check size={18} color={theme.primary} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                )}
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <Text style={[styles.pickerEmpty, { color: theme.muted }]}>
                {banks.length === 0 ? 'Could not load banks. Check your connection.' : 'No banks match your search.'}
              </Text>
            }
          />
        </View>
      </View>
    </Modal>
  );

  return (
    <ScreenBackground>
      <AppHeader
        title="Withdraw Funds"
        subtitle="Transfer to bank account"
        showBack={true}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.container}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + 40 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Balance Glass Card */}
          <GlassCard style={styles.balanceCard}>
            <View style={styles.balanceTopRow}>
              <Sparkles size={14} color={theme.primary} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
              <Text style={[styles.balanceLabel, { color: theme.muted }]}>Available balance</Text>
            </View>
            <Text style={[styles.balanceValue, { color: theme.text }]}>{naira(balance)}</Text>
          </GlassCard>

          {/* Form Card */}
          <GlassCard style={styles.formCard}>
            {/* Amount */}
            <Text style={[styles.label, { color: theme.text }]}>Withdrawal Amount (₦)</Text>
            <TextInput
              style={[
                styles.input,
                {
                  borderColor: theme.border,
                  color: theme.text,
                  backgroundColor: theme.inputBg,
                },
              ]}
              placeholder={`Min ${naira(minAmount)}`}
              placeholderTextColor={theme.placeholder}
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={(t) => setAmount(t.replace(/[^0-9.]/g, ''))}
            />

            <View style={styles.quickRow}>
              {QUICK_AMOUNTS.map((q) => (
                <TouchableOpacity
                  key={q}
                  style={[
                    styles.quickBtn,
                    {
                      backgroundColor: amount === String(q)
                        ? (theme.isDark ? 'rgba(59, 130, 246, 0.22)' : 'rgba(37, 99, 235, 0.12)')
                        : theme.surface,
                      borderColor: amount === String(q) ? theme.primary : theme.borderSubtle,
                    },
                  ]}
                  onPress={() => setAmount(String(q))}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.quickText, { color: amount === String(q) ? theme.primary : theme.text }]}>
                    ₦{q.toLocaleString()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {numAmount > 0 && numAmount > balance && (
              <View style={styles.errorRow}>
                <AlertCircle size={14} color={theme.danger} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                <Text style={[styles.errorText, { color: theme.danger }]}>Amount exceeds your available balance.</Text>
              </View>
            )}
            {numAmount > 0 && numAmount < minAmount && (
              <View style={styles.errorRow}>
                <AlertCircle size={14} color={theme.danger} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                <Text style={[styles.errorText, { color: theme.danger }]}>Minimum withdrawal is {naira(minAmount)}.</Text>
              </View>
            )}

            {/* Destination Bank */}
            <Text style={[styles.label, { color: theme.text, marginTop: 8 }]}>Destination Bank</Text>
            <TouchableOpacity
              style={[
                styles.bankSelectBtn,
                {
                  borderColor: theme.border,
                  backgroundColor: theme.inputBg,
                },
              ]}
              onPress={() => setBankPickerOpen(true)}
              activeOpacity={0.8}
            >
              <Building2
                size={18}
                color={selectedBank ? theme.primary : theme.muted}
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ marginRight: 10 }}
              />
              <Text
                style={[
                  styles.inputText,
                  { color: selectedBank ? theme.text : theme.placeholder, flex: 1 },
                ]}
                numberOfLines={1}
              >
                {selectedBank ? selectedBank.name : 'Tap to choose your bank'}
              </Text>
              <ChevronDown size={18} color={theme.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
            </TouchableOpacity>

            {/* Account number */}
            <Text style={[styles.label, { color: theme.text, marginTop: 14 }]}>Account Number (10 digits)</Text>
            <TextInput
              style={[
                styles.input,
                {
                  borderColor: theme.border,
                  color: theme.text,
                  backgroundColor: theme.inputBg,
                },
              ]}
              placeholder="10-digit NUBAN"
              placeholderTextColor={theme.placeholder}
              keyboardType="number-pad"
              maxLength={10}
              value={accountNumber}
              onChangeText={(t) => setAccountNumber(t.replace(/[^0-9]/g, ''))}
            />

            {/* Resolved account name */}
            {resolveState === 'loading' && (
              <View style={[styles.resolveRow, { backgroundColor: theme.isDark ? 'rgba(59, 130, 246, 0.12)' : 'rgba(37, 99, 235, 0.08)' }]}>
                <ActivityIndicator size="small" color={theme.primary} />
                <Text style={[styles.resolvingText, { color: theme.primary }]}>Verifying account name via Paystack…</Text>
              </View>
            )}
            {resolveState === 'ok' && accountName !== '' && (
              <View style={[styles.resolveRow, { backgroundColor: theme.isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(5, 150, 105, 0.10)', borderColor: theme.success, borderWidth: 1 }]}>
                <CheckCircle2 size={16} color={theme.success} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                <Text style={[styles.resolveOkText, { color: theme.success }]}>{accountName}</Text>
              </View>
            )}
            {resolveState === 'fail' && (
              <View style={[styles.resolveRow, { backgroundColor: theme.isDark ? 'rgba(239, 68, 68, 0.16)' : 'rgba(220, 38, 38, 0.10)', borderColor: theme.danger, borderWidth: 1 }]}>
                <AlertCircle size={16} color={theme.danger} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                <Text style={[styles.resolveFailText, { color: theme.danger }]}>
                  Could not verify account. Please double-check bank and number.
                </Text>
              </View>
            )}

            {/* Live Fee Breakdown */}
            {numAmount > 0 && (
              <View style={[styles.feeCard, { borderColor: theme.borderSubtle, backgroundColor: theme.isDark ? 'rgba(15, 23, 42, 0.50)' : 'rgba(241, 245, 249, 0.60)' }]}>
                <View style={styles.feeRow}>
                  <Text style={[styles.feeLabel, { color: theme.muted }]}>Withdrawal fee</Text>
                  <Text style={[styles.feeValue, { color: theme.text }]}>{naira(fee)}</Text>
                </View>
                <View style={styles.feeRow}>
                  <Text style={[styles.feeLabel, { color: theme.muted }]}>Platform margin</Text>
                  <Text style={[styles.feeValue, { color: theme.text }]}>{naira(margin)}</Text>
                </View>
                <View style={[styles.feeRow, styles.feeTotalRow, { borderTopColor: theme.borderSubtle }]}>
                  <Text style={[styles.feeTotalLabel, { color: theme.text }]}>You receive</Text>
                  <Text style={[styles.feeTotalValue, { color: theme.success }]}>{naira(net)}</Text>
                </View>
              </View>
            )}

            <TouchableOpacity
              activeOpacity={0.85}
              disabled={!canSubmit || submitting}
              onPress={() => setConfirmOpen(true)}
              style={{ marginTop: 14 }}
            >
              <LinearGradient
                colors={canSubmit && !submitting ? palette.primaryGradient : (theme.isDark ? ['#334155', '#1e293b'] : ['#cbd5e1', '#94a3b8'])}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.submit}
              >
                {submitting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Text style={styles.submitText}>Continue to Review</Text>
                    <ArrowRight size={17} color="#ffffff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>

            <View style={styles.disclaimerRow}>
              <ShieldCheck size={14} color={theme.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
              <Text style={[styles.disclaimer, { color: theme.muted }]}>
                Withdrawals are audited and dispatched securely via banking network.
              </Text>
            </View>
          </GlassCard>
        </ScrollView>
      </KeyboardAvoidingView>

      {renderBankPicker()}

      {/* Confirm modal */}
      <Modal visible={confirmOpen} animationType="fade" transparent>
        <View style={styles.pickerOverlay}>
          <View style={[styles.confirmSheet, { backgroundColor: theme.surfaceElevated, borderColor: theme.border }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.confirmTitle, { color: theme.text }]}>Confirm Withdrawal</Text>
              <TouchableOpacity onPress={() => setConfirmOpen(false)} style={styles.pickerCloseBtn}>
                <X size={20} color={theme.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
              </TouchableOpacity>
            </View>

            <View style={styles.confirmRow}>
              <Text style={[styles.confirmLabel, { color: theme.muted }]}>Gross Amount</Text>
              <Text style={[styles.confirmValue, { color: theme.text }]}>{naira(numAmount)}</Text>
            </View>
            <View style={styles.confirmRow}>
              <Text style={[styles.confirmLabel, { color: theme.muted }]}>Destination Bank</Text>
              <Text style={[styles.confirmValue, { color: theme.text }]}>{selectedBank?.name ?? '—'}</Text>
            </View>
            <View style={styles.confirmRow}>
              <Text style={[styles.confirmLabel, { color: theme.muted }]}>Account Number</Text>
              <Text style={[styles.confirmValue, { color: theme.text }]}>{accountNumber}</Text>
            </View>
            <View style={styles.confirmRow}>
              <Text style={[styles.confirmLabel, { color: theme.muted }]}>Beneficiary Name</Text>
              <Text style={[styles.confirmValue, { color: theme.text }]}>{accountName}</Text>
            </View>
            <View style={[styles.confirmRow, styles.feeTotalRow, { borderTopColor: theme.borderSubtle, marginTop: 8 }]}>
              <Text style={[styles.feeTotalLabel, { color: theme.text }]}>Net Payout</Text>
              <Text style={[styles.feeTotalValue, { color: theme.success }]}>{naira(net)}</Text>
            </View>

            {pinEnabled && bioStatus?.available && (
              <View style={{ marginTop: 14 }}>
                <TouchableOpacity
                  onPress={handleBiometricAuthorize}
                  disabled={submitting}
                  style={[
                    styles.bioAuthBtn,
                    {
                      backgroundColor: theme.isDark ? 'rgba(37, 99, 235, 0.16)' : 'rgba(37, 99, 235, 0.08)',
                      borderColor: theme.primary,
                    },
                  ]}
                  activeOpacity={0.8}
                >
                  {Platform.OS === 'ios' && bioStatus.biometricType === 'Face ID' ? (
                    <ScanFace size={20} color={theme.primary} strokeWidth={2} />
                  ) : (
                    <Fingerprint size={20} color={theme.primary} strokeWidth={2} />
                  )}
                  <Text style={[styles.bioAuthBtnText, { color: theme.primary }]}>
                    Authorize with {bioStatus.biometricType === 'Face ID' ? 'Face ID' : 'Fingerprint'}
                  </Text>
                </TouchableOpacity>

                <View style={styles.orDividerRow}>
                  <View style={[styles.orDividerLine, { backgroundColor: theme.borderSubtle }]} />
                  <Text style={[styles.orDividerText, { color: theme.muted }]}>OR ENTER 4-DIGIT PIN</Text>
                  <View style={[styles.orDividerLine, { backgroundColor: theme.borderSubtle }]} />
                </View>
              </View>
            )}

            {pinEnabled && (
              <View style={{ marginTop: bioStatus?.available ? 0 : 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <KeyRound size={15} color={theme.primary} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                  <Text style={[styles.label, { color: theme.text, marginBottom: 0 }]}>Transaction PIN</Text>
                </View>
                <TextInput
                  style={[
                    styles.input,
                    {
                      borderColor: theme.border,
                      color: theme.text,
                      backgroundColor: theme.inputBg,
                    },
                  ]}
                  placeholder="••••"
                  placeholderTextColor={theme.placeholder}
                  keyboardType="number-pad"
                  secureTextEntry
                  maxLength={4}
                  value={pin}
                  onChangeText={(t) => setPin(t.replace(/[^0-9]/g, ''))}
                />
              </View>
            )}

            <View style={styles.confirmActions}>
              <TouchableOpacity
                style={[
                  styles.confirmBtn,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderWidth: 1,
                  },
                ]}
                onPress={() => setConfirmOpen(false)}
                disabled={submitting}
                activeOpacity={0.7}
              >
                <Text style={[styles.confirmCancelText, { color: theme.text }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmBtn, { flex: 1.5 }]}
                onPress={() => submit()}
                disabled={submitting || (pinEnabled && pin.length !== 4)}
                activeOpacity={0.85}
              >
                <LinearGradient
                  colors={palette.primaryGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.confirmGo, (pinEnabled && pin.length !== 4) && { opacity: 0.6 }]}
                >
                  {submitting ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.confirmGoText}>Confirm & Payout</Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1 },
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

  formCard: {
    padding: 20,
    borderRadius: 22,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 10,
  },
  bankSelectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    marginBottom: 6,
  },
  inputText: {
    fontSize: 15,
    fontWeight: '500',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
  },

  quickRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  quickBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  quickText: {
    fontSize: 12,
    fontWeight: '700',
  },

  resolveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    marginBottom: 14,
  },
  resolvingText: {
    fontSize: 13,
    fontWeight: '600',
  },
  resolveOkText: {
    fontSize: 13,
    fontWeight: '700',
  },
  resolveFailText: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
    flex: 1,
  },

  feeCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
  },
  feeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  feeLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  feeValue: {
    fontSize: 13,
    fontWeight: '700',
  },
  feeTotalRow: {
    borderTopWidth: 1,
    paddingTop: 8,
    marginTop: 4,
    marginBottom: 0,
  },
  feeTotalLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  feeTotalValue: {
    fontSize: 16,
    fontWeight: '800',
  },

  submit: {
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
  submitText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  disclaimerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
  },
  disclaimer: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 16,
  },

  pickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  pickerSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    padding: 24,
    maxHeight: '80%',
    paddingBottom: Platform.OS === 'ios' ? 40 : 28,
  },
  pickerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  pickerTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  pickerCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    marginBottom: 16,
    gap: 10,
  },
  pickerSearchInput: {
    flex: 1,
    fontSize: 15,
  },
  bankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderBottomWidth: 1,
  },
  bankName: {
    fontSize: 15,
    fontWeight: '500',
  },
  pickerEmpty: {
    textAlign: 'center',
    paddingVertical: 24,
    fontSize: 14,
  },

  confirmSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    padding: 24,
    paddingBottom: Platform.OS === 'ios' ? 40 : 28,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  confirmTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  confirmRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  confirmLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  confirmValue: {
    fontSize: 14,
    fontWeight: '700',
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 18,
  },
  confirmBtn: {
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmCancelText: {
    fontWeight: '700',
    fontSize: 14,
  },
  confirmGo: {
    width: '100%',
    height: '100%',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmGoText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 14,
  },
  bioAuthBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  bioAuthBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  orDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 12,
    gap: 10,
  },
  orDividerLine: {
    flex: 1,
    height: 1,
  },
  orDividerText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    textAlign: 'center',
  },
});
