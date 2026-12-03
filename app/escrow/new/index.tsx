// app/escrow/new/index.tsx
// Create Escrow Deal — mirrors user/escrow-new.php
// Features: seller lookup (AJAX), fee_option selector, contract terms, live fee preview.

import React, { useState, useContext, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ShieldCheck,
  Search,
  UserCheck,
  Percent,
  Check,
  ArrowRight,
  Sparkles,
  Lock,
  FileText,
} from 'lucide-react-native';
import { AuthContext } from '../../../lib/AuthContext';
import { useTheme, palette } from '../../../lib/theme';
import { EscrowService, type FeeOption, type SellerLookup } from '../../../lib/EscrowService';
import { ScreenBackground } from '../../../lib/components/ScreenBackground';
import { AppHeader } from '../../../lib/components/AppHeader';
import { GlassCard } from '../../../lib/components/GlassCard';

const FEE_PERCENT = 2.5;

const FEE_OPTIONS: { value: FeeOption; label: string; sub: string }[] = [
  { value: 'auto_deduct', label: 'Auto-deduct fee', sub: 'Buyer pays amount + fee now' },
  { value: 'i_cover', label: 'I cover the fee', sub: 'Buyer covers the full fee on top' },
  { value: 'split', label: 'Split the fee', sub: 'Buyer and seller split 50/50' },
  { value: 'pass', label: 'Pass the fee', sub: 'Seller bears the fee from payout' },
];

const OPTION_LABELS: Record<FeeOption, string> = {
  auto_deduct: 'Auto-deduct fee',
  i_cover: 'I cover the fee',
  split: 'Split the fee',
  pass: 'Pass the fee',
};

const WHO_PAYS: Record<FeeOption, string> = {
  auto_deduct: 'Buyer',
  i_cover: 'Buyer',
  split: 'Buyer + Seller',
  pass: 'Seller',
};

const naira = (n: number) =>
  '₦' + n.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function NewDealScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { token } = useContext(AuthContext);

  // Form state
  const [sellerIdentifier, setSellerIdentifier] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [contractTerms, setContractTerms] = useState('');
  const [feeOption, setFeeOption] = useState<FeeOption>('auto_deduct');

  // Seller lookup state
  const [sellerInfo, setSellerInfo] = useState<SellerLookup | null>(null);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupStatus, setLookupStatus] = useState<{ text: string; ok?: boolean } | null>(null);

  // Create state
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!token) router.replace('/login');
  }, [token]);

  if (!token) return null;

  // ----- Seller lookup -----
  const lookupSeller = useCallback(async () => {
    const val = sellerIdentifier.trim();
    if (!val) {
      setLookupStatus({ text: 'Enter a seller email or phone number first.', ok: false });
      return;
    }
    setLookupBusy(true);
    setLookupStatus({ text: 'Looking up the seller…' });
    setSellerInfo(null);
    try {
      const info = await EscrowService.lookupSeller(val);
      if (!info.exists) {
        setLookupStatus({ text: 'No SecurePay account found with that email or phone. The seller must register first.', ok: false });
        return;
      }
      if (info.is_self) {
        setLookupStatus({ text: 'That is your own account. You cannot open a deal with yourself.', ok: false });
        return;
      }
      setSellerInfo(info);
      setLookupStatus({ text: `Seller confirmed: ${info.full_name}`, ok: true });
    } catch (e: unknown) {
      setLookupStatus({ text: e instanceof Error ? e.message : 'Lookup failed. Try again.', ok: false });
    } finally {
      setLookupBusy(false);
    }
  }, [sellerIdentifier]);

  // ----- Create deal -----
  const handleCreate = useCallback(async () => {
    const amt = parseFloat(amount);
    if (!sellerInfo?.user_id) {
      Alert.alert('Seller required', 'Please look up and confirm the seller first.');
      return;
    }
    if (!title.trim()) {
      Alert.alert('Title required', 'Enter a deal title.');
      return;
    }
    if (isNaN(amt) || amt <= 0) {
      Alert.alert('Amount required', 'Enter a valid deal amount.');
      return;
    }

    setCreating(true);
    try {
      const terms = contractTerms
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

      const deal = await EscrowService.createDeal({
        seller_identifier: sellerIdentifier.trim(),
        title: title.trim(),
        description: description.trim() || undefined,
        amount: amt,
        contract_terms: terms.length > 0 ? terms : undefined,
        fee_option: feeOption,
      });
      router.push(`/escrow/${deal.id}`);
    } catch (e: unknown) {
      Alert.alert('Failed', e instanceof Error ? e.message : 'Could not create deal. Try again.');
    } finally {
      setCreating(false);
    }
  }, [sellerInfo, title, description, amount, contractTerms, feeOption, sellerIdentifier]);

  // ----- Fee preview -----
  const feePreview = useMemo(() => {
    const amt = parseFloat(amount) || 0;
    if (amt <= 0) return null;
    const fee = Math.round((amt * FEE_PERCENT) / 100 * 100) / 100;
    let buyerShare: number, sellerShare: number, sellerPayout: number;
    switch (feeOption) {
      case 'split':
        buyerShare = Math.round((fee / 2) * 100) / 100;
        sellerShare = Math.round((fee - buyerShare) * 100) / 100;
        break;
      case 'pass':
        buyerShare = 0;
        sellerShare = fee;
        break;
      default: // auto_deduct, i_cover
        buyerShare = fee;
        sellerShare = 0;
        break;
    }
    // Buyer funds deal amount + their fee share; seller receives amount minus theirs.
    const totalPaid = Math.round((amt + buyerShare) * 100) / 100;
    sellerPayout = Math.round((amt - sellerShare) * 100) / 100;
    return { fee, totalPaid, buyerShare, sellerShare, sellerPayout };
  }, [amount, feeOption]);

  return (
    <ScreenBackground>
      <AppHeader
        title="Create Escrow Deal"
        subtitle="Secure buyer-seller protection"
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
          {/* Section 1: Seller Verification */}
          <GlassCard style={styles.cardSection}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Seller Information</Text>
            <Text style={[styles.sectionSub, { color: theme.muted }]}>
              Enter the seller's registered email or phone number to link the deal.
            </Text>

            <View style={styles.lookupRow}>
              <TextInput
                style={[
                  styles.lookupInput,
                  {
                    borderColor: theme.border,
                    backgroundColor: theme.inputBg,
                    color: theme.text,
                  },
                ]}
                placeholder="seller@example.com or 080..."
                placeholderTextColor={theme.placeholder}
                autoCapitalize="none"
                keyboardType="email-address"
                value={sellerIdentifier}
                onChangeText={setSellerIdentifier}
              />
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={lookupSeller}
                disabled={lookupBusy}
              >
                <LinearGradient
                  colors={palette.primaryGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.lookupBtn}
                >
                  {lookupBusy ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <>
                      <Search size={14} color="#ffffff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                      <Text style={styles.lookupBtnText}>Check</Text>
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </View>

            {lookupStatus && (
              <Text
                style={[
                  styles.lookupStatus,
                  { color: lookupStatus.ok === false ? theme.danger : theme.success },
                ]}
              >
                {lookupStatus.text}
              </Text>
            )}

            {sellerInfo && (
              <GlassCard
                style={[
                  styles.sellerCard,
                  {
                    backgroundColor: theme.isDark
                      ? 'rgba(16, 185, 129, 0.12)'
                      : 'rgba(5, 150, 105, 0.08)',
                    borderColor: theme.success,
                  },
                ]}
              >
                <View style={styles.sellerRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sellerName, { color: theme.text }]}>{sellerInfo.full_name}</Text>
                    <Text style={[styles.sellerDetail, { color: theme.muted }]}>
                      {sellerInfo.email || '—'} · {sellerInfo.phone || '—'}
                    </Text>
                    <Text style={[styles.sellerDetail, { color: theme.muted }]}>
                      KYC: {(sellerInfo.kyc_tier || 'none').replace('_', ' ').toUpperCase()}
                    </Text>
                  </View>
                  {sellerInfo.trust_badge && (
                    <View style={[styles.trustPill, { backgroundColor: theme.isDark ? 'rgba(16, 185, 129, 0.22)' : 'rgba(5, 150, 105, 0.15)' }]}>
                      <ShieldCheck size={12} color={theme.success} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                      <Text style={[styles.trustPillText, { color: theme.success }]}>Verified</Text>
                    </View>
                  )}
                </View>
              </GlassCard>
            )}
          </GlassCard>

          {/* Section 2: Deal Particulars */}
          <GlassCard style={styles.cardSection}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Deal Particulars</Text>

            <Text style={[styles.label, { color: theme.text }]}>Deal Title</Text>
            <TextInput
              style={[
                styles.input,
                {
                  borderColor: theme.border,
                  backgroundColor: theme.inputBg,
                  color: theme.text,
                },
              ]}
              placeholder="e.g. MacBook Pro M3 Delivery"
              placeholderTextColor={theme.placeholder}
              value={title}
              onChangeText={setTitle}
            />

            <Text style={[styles.label, { color: theme.text }]}>Deal Amount (₦)</Text>
            <TextInput
              style={[
                styles.input,
                {
                  borderColor: theme.border,
                  backgroundColor: theme.inputBg,
                  color: theme.text,
                },
              ]}
              placeholder="e.g. 50000"
              placeholderTextColor={theme.placeholder}
              keyboardType="numeric"
              value={amount}
              onChangeText={(t) => setAmount(t.replace(/[^0-9.]/g, ''))}
            />

            <Text style={[styles.label, { color: theme.text }]}>Description (optional)</Text>
            <TextInput
              style={[
                styles.textArea,
                {
                  borderColor: theme.border,
                  backgroundColor: theme.inputBg,
                  color: theme.text,
                },
              ]}
              placeholder="Describe deliverables, condition, or shipping specifics..."
              placeholderTextColor={theme.placeholder}
              multiline
              numberOfLines={3}
              value={description}
              onChangeText={setDescription}
            />

            <Text style={[styles.label, { color: theme.text }]}>Contract Terms (one condition per line)</Text>
            <TextInput
              style={[
                styles.textArea,
                {
                  borderColor: theme.border,
                  backgroundColor: theme.inputBg,
                  color: theme.text,
                },
              ]}
              placeholder={"Delivery within 5 days\nInspection window: 24 hours\nOriginal box and accessories included"}
              placeholderTextColor={theme.placeholder}
              multiline
              numberOfLines={3}
              value={contractTerms}
              onChangeText={setContractTerms}
            />
          </GlassCard>

          {/* Section 3: Platform Fee Structure */}
          <GlassCard style={styles.cardSection}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 0 }]}>Escrow Fee Option</Text>
              <View style={[styles.feeTag, { backgroundColor: theme.isDark ? 'rgba(59, 130, 246, 0.20)' : 'rgba(37, 99, 235, 0.12)' }]}>
                <Percent size={11} color={theme.primary} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                <Text style={[styles.feeTagText, { color: theme.primary }]}>{FEE_PERCENT}% Fee</Text>
              </View>
            </View>

            <View style={styles.feeGrid}>
              {FEE_OPTIONS.map((opt) => {
                const isSelected = feeOption === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[
                      styles.feeCard,
                      {
                        backgroundColor: isSelected
                          ? (theme.isDark ? 'rgba(59, 130, 246, 0.22)' : 'rgba(37, 99, 235, 0.12)')
                          : (theme.isDark ? 'rgba(15, 23, 42, 0.50)' : 'rgba(241, 245, 249, 0.60)'),
                        borderColor: isSelected ? theme.primary : theme.borderSubtle,
                        borderWidth: isSelected ? 1.5 : 1,
                      },
                    ]}
                    onPress={() => setFeeOption(opt.value)}
                    activeOpacity={0.8}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                      <Text
                        style={[
                          styles.feeLabel,
                          { color: isSelected ? theme.primary : theme.text },
                        ]}
                      >
                        {opt.label}
                      </Text>
                      {isSelected && (
                        <Check size={14} color={theme.primary} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
                      )}
                    </View>
                    <Text style={[styles.feeSub, { color: theme.muted }]}>{opt.sub}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Fee Summary Live Breakdown */}
            {feePreview && (
              <View style={[styles.previewCard, { borderColor: theme.borderSubtle, backgroundColor: theme.isDark ? 'rgba(15, 23, 42, 0.50)' : 'rgba(241, 245, 249, 0.60)' }]}>
                <View style={styles.previewTopRow}>
                  <Sparkles size={13} color={theme.primary} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                  <Text style={[styles.previewTitle, { color: theme.muted }]}>Financial Summary</Text>
                </View>

                <View style={styles.previewRow}>
                  <Text style={[styles.previewLabel, { color: theme.muted }]}>Deal Amount</Text>
                  <Text style={[styles.previewValue, { color: theme.text }]}>{naira(parseFloat(amount) || 0)}</Text>
                </View>

                <View style={styles.previewRow}>
                  <Text style={[styles.previewLabel, { color: theme.muted }]}>Platform Fee ({FEE_PERCENT}%)</Text>
                  <Text style={[styles.previewValue, { color: theme.text }]}>{naira(feePreview.fee)}</Text>
                </View>

                <View style={styles.previewRow}>
                  <Text style={[styles.previewLabel, { color: theme.muted }]}>Who Bears Fee</Text>
                  <Text style={[styles.previewValue, { color: theme.text }]}>{WHO_PAYS[feeOption]}</Text>
                </View>

                <View style={styles.previewRow}>
                  <Text style={[styles.previewLabel, { color: theme.muted }]}>Seller Payout</Text>
                  <Text style={[styles.previewValue, { color: theme.success }]}>{naira(feePreview.sellerPayout)}</Text>
                </View>

                <View style={[styles.previewRow, styles.previewTotal, { borderTopColor: theme.borderSubtle }]}>
                  <Text style={[styles.previewTotalLabel, { color: theme.text }]}>Total Paid by Buyer</Text>
                  <Text style={[styles.previewTotalValue, { color: theme.primary }]}>{naira(feePreview.totalPaid)}</Text>
                </View>
              </View>
            )}
          </GlassCard>

          {/* Create Button */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleCreate}
            disabled={creating}
            style={{ marginTop: 6 }}
          >
            <LinearGradient
              colors={palette.primaryGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.createBtn}
            >
              {creating ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Text style={styles.createBtnText}>Create Deal & Continue</Text>
                  <ArrowRight size={17} color="#ffffff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 16, gap: 16 },

  cardSection: {
    padding: 18,
    borderRadius: 22,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  sectionSub: {
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 12,
  },

  label: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 12,
    marginBottom: 6,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 15,
    textAlignVertical: 'top',
    minHeight: 80,
  },

  // Lookup
  lookupRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  lookupInput: {
    flex: 1,
    height: 48,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  lookupBtn: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5,
  },
  lookupBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  lookupStatus: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 8,
  },

  sellerCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginTop: 10,
  },
  sellerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  sellerName: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  sellerDetail: {
    fontSize: 12,
    marginTop: 2,
  },
  trustPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  trustPillText: {
    fontSize: 11,
    fontWeight: '700',
  },

  // Fee option grid
  feeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  feeTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  feeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  feeCard: {
    width: '48.5%',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  feeLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  feeSub: {
    fontSize: 10,
    lineHeight: 14,
    marginTop: 2,
  },

  // Fee preview
  previewCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginTop: 14,
  },
  previewTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 8,
  },
  previewTitle: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  previewLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  previewValue: {
    fontSize: 13,
    fontWeight: '700',
  },
  previewTotal: {
    borderTopWidth: 1,
    paddingTop: 8,
    marginTop: 6,
  },
  previewTotalLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  previewTotalValue: {
    fontSize: 16,
    fontWeight: '800',
  },

  createBtn: {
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
  createBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
});
