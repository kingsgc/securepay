// app/dashboard/kyc.tsx
// Identity verification (Trust Ladder) — BVN, NIN, or manual admin review.
// Talks to POST /kyc/verify_identity.php via services/api.ts.

import React, { useCallback, useContext, useState } from 'react';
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
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Fingerprint,
  FileCheck,
  UserCheck,
  Sparkles,
  ArrowRight,
  Lock,
} from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { AuthContext } from '../../lib/AuthContext';
import { useTheme, palette } from '../../lib/theme';
import { KycService, type KycTier } from '../../lib/api';
import { ScreenBackground } from '../../lib/components/ScreenBackground';
import { AppHeader } from '../../lib/components/AppHeader';
import { GlassCard } from '../../lib/components/GlassCard';

type Method = 'bvn' | 'nin' | 'manual';

const TIER_LABELS: Record<KycTier, string> = {
  none: 'Not verified',
  tier_1: 'Tier 1 · BVN verified',
  tier_2: 'Tier 2 · Trusted',
  tier_3: 'Tier 3 · Premium',
};

export default function KycScreen() {
  const { token, user } = useContext(AuthContext);
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const [method, setMethod] = useState<Method>('bvn');
  const [bvn, setBvn] = useState('');
  const [nin, setNin] = useState('');
  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState('');
  const [busy, setBusy] = useState(false);
   const [selectedFile, setSelectedFile] = useState<any>(null);
   const [uploading, setUploading] = useState(false);
  const profile: Record<string, unknown> = user ?? {};
  const currentTier = (profile.kyc_tier as KycTier) ?? 'none';
  const bvnVerified = Boolean(profile.bvn_verified);
  const ninVerified = Boolean(profile.nin_verified);

  const submit = useCallback(async () => {
    if (!token) {
      Alert.alert('Not signed in', 'Please log in first.');
      return;
    }
    setBusy(true);
    try {
      if (method === 'bvn') {
        const res = await KycService.verifyBvn(token, {
          bvn: bvn.trim(),
          full_name: fullName.trim(),
          date_of_birth: dob.trim(),
        });
        Alert.alert(
          'Verified',
          res.kyc_tier === 'tier_1'
            ? 'BVN verified. You are now Tier 1.'
            : 'BVN verified.',
          [{ text: 'OK', onPress: () => router.back() }],
        );
      } else if (method === 'nin') {
        const res = await KycService.submitNin(token, nin.trim());
        Alert.alert(
          'Submitted',
          res.nin_pending
            ? 'NIN recorded. Verification is pending confirmation.'
            : 'NIN submitted.',
        );
      } else {
        await KycService.submitManualKyc(token, {
          full_name: fullName.trim(),
          date_of_birth: dob.trim(),
        });
        Alert.alert(
          'Submitted',
          'Your details were sent for manual review. We will notify you once an admin approves.',
          [{ text: 'OK', onPress: () => router.back() }],
        );
      }
    } catch (e) {
      Alert.alert('Failed', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, [token, method, bvn, nin, fullName, dob]);

  // Pick a document (image) for manual KYC
  const pickDocument = useCallback(async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'Please grant media library permissions to select a document.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 1,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setSelectedFile(result.assets[0] as any);
    }
  }, []);

  // Upload the selected document
  const uploadDocument = useCallback(async () => {
    if (!selectedFile) {
      Alert.alert('No document', 'Please select a document first.');
      return;
    }
    setUploading(true);
    try {
      await KycService.uploadKycDocument(
        token, 
        'manual', 
        selectedFile.uri, 
        selectedFile.uri.split('/').pop() || 'document.jpg', 
        selectedFile.type ?? 'image/jpeg'
      );
      Alert.alert('Uploaded', 'Document uploaded successfully. It will be reviewed by admin.');
    } catch (e) {
      Alert.alert('Upload failed', e instanceof Error ? e.message : String(e));
    } finally {
      setUploading(false);
    }
  }, [token, selectedFile]);


  const canSubmit = (() => {
    if (busy) return false;
    if (method === 'bvn') return bvn.trim().length === 11 && fullName.trim() !== '' && dob.trim() !== '';
    if (method === 'nin') return nin.trim().length === 11;
    return fullName.trim() !== '' && dob.trim() !== '' && (method !== 'manual' || selectedFile !== null);
  })();

  const methodsList: { id: Method; title: string; sub: string; icon: typeof Fingerprint }[] = [
    { id: 'bvn', title: 'BVN', sub: 'Instant · Tier 1', icon: Fingerprint },
    { id: 'nin', title: 'NIN', sub: 'Pending check', icon: FileCheck },
    { id: 'manual', title: 'Manual', sub: 'Admin review', icon: UserCheck },
  ];

  return (
    <ScreenBackground>
      <AppHeader
        title="Identity Verification"
        subtitle="Trust Ladder & Tier Limits"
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
          {/* Current Tier Status Glass Card */}
          <GlassCard elevated style={styles.statusCard}>
            <View style={styles.statusHeader}>
              <View
                style={[
                  styles.statusIconBadge,
                  {
                    backgroundColor: theme.isDark
                      ? 'rgba(59, 130, 246, 0.20)'
                      : 'rgba(37, 99, 235, 0.12)',
                  },
                ]}
              >
                <ShieldCheck size={22} color={theme.primary} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.statusTierLabel, { color: theme.muted }]}>Current Trust Tier</Text>
                <Text style={[styles.statusTierValue, { color: theme.text }]}>
                  {TIER_LABELS[currentTier] ?? currentTier}
                </Text>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: theme.borderSubtle }]} />

            <View style={styles.statusRow}>
              <Text style={[styles.statusLabel, { color: theme.muted }]}>BVN Status</Text>
              <View style={styles.badgeWrap}>
                {bvnVerified ? (
                  <View style={[styles.pill, { backgroundColor: theme.isDark ? 'rgba(16, 185, 129, 0.18)' : 'rgba(5, 150, 105, 0.12)' }]}>
                    <CheckCircle2 size={13} color={theme.success} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                    <Text style={[styles.pillText, { color: theme.success }]}>Verified</Text>
                  </View>
                ) : (
                  <View style={[styles.pill, { backgroundColor: theme.isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(100, 116, 139, 0.10)' }]}>
                    <Text style={[styles.pillText, { color: theme.muted }]}>Not verified</Text>
                  </View>
                )}
              </View>
            </View>

            <View style={styles.statusRow}>
              <Text style={[styles.statusLabel, { color: theme.muted }]}>NIN Status</Text>
              <View style={styles.badgeWrap}>
                {ninVerified ? (
                  <View style={[styles.pill, { backgroundColor: theme.isDark ? 'rgba(16, 185, 129, 0.18)' : 'rgba(5, 150, 105, 0.12)' }]}>
                    <CheckCircle2 size={13} color={theme.success} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                    <Text style={[styles.pillText, { color: theme.success }]}>Verified</Text>
                  </View>
                ) : (
                  <View style={[styles.pill, { backgroundColor: theme.isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(100, 116, 139, 0.10)' }]}>
                    <Text style={[styles.pillText, { color: theme.muted }]}>Not verified</Text>
                  </View>
                )}
              </View>
            </View>
          </GlassCard>

          {/* Verification Method Segment Selector */}
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Select Verification Method</Text>
          <View style={styles.methodsRow}>
            {methodsList.map((m) => {
              const IconComp = m.icon;
              const isSelected = method === m.id;
              return (
                <GlassCard
                  key={m.id}
                  style={[
                    styles.methodTab,
                    isSelected && {
                      backgroundColor: theme.isDark
                        ? 'rgba(59, 130, 246, 0.20)'
                        : 'rgba(37, 99, 235, 0.12)',
                      borderColor: theme.primary,
                    },
                  ]}
                  onPress={() => setMethod(m.id)}
                >
                  <IconComp
                    size={20}
                    color={isSelected ? theme.primary : theme.muted}
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <Text
                    style={[
                      styles.methodTitle,
                      { color: isSelected ? theme.primary : theme.text },
                    ]}
                  >
                    {m.title}
                  </Text>
                  <Text
                    style={[
                      styles.methodSub,
                      { color: isSelected ? theme.primary : theme.muted },
                    ]}
                  >
                    {m.sub}
                  </Text>
                </GlassCard>
              );
            })}
          </View>

          {/* Form Card */}
          <GlassCard style={styles.formCard}>
            {method === 'bvn' && (
              <View>
                <Text style={[styles.label, { color: theme.text }]}>Bank Verification Number (11 digits)</Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      borderColor: theme.border,
                      color: theme.text,
                      backgroundColor: theme.inputBg,
                    },
                  ]}
                  placeholder="12345678901"
                  placeholderTextColor={theme.placeholder}
                  keyboardType="number-pad"
                  maxLength={11}
                  value={bvn}
                  onChangeText={(t) => setBvn(t.replace(/[^0-9]/g, ''))}
                />

                <Text style={[styles.label, { color: theme.text }]}>Full Name (exact match on BVN)</Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      borderColor: theme.border,
                      color: theme.text,
                      backgroundColor: theme.inputBg,
                    },
                  ]}
                  placeholder="Chinedu Okafor"
                  placeholderTextColor={theme.placeholder}
                  autoCapitalize="words"
                  value={fullName}
                  onChangeText={setFullName}
                />

                <Text style={[styles.label, { color: theme.text }]}>Date of Birth (YYYY-MM-DD)</Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      borderColor: theme.border,
                      color: theme.text,
                      backgroundColor: theme.inputBg,
                    },
                  ]}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={theme.placeholder}
                  autoCapitalize="none"
                  value={dob}
                  onChangeText={setDob}
                />

                <View style={styles.hintBox}>
                  <Lock size={13} color={theme.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                  <Text style={[styles.hintText, { color: theme.muted }]}>
                    BVN details are verified instantly via secure banking network lookup.
                  </Text>
                </View>
              </View>
            )}

            {method === 'nin' && (
              <View>
                <Text style={[styles.label, { color: theme.text }]}>National Identity Number (11 digits)</Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      borderColor: theme.border,
                      color: theme.text,
                      backgroundColor: theme.inputBg,
                    },
                  ]}
                  placeholder="12345678901"
                  placeholderTextColor={theme.placeholder}
                  keyboardType="number-pad"
                  maxLength={11}
                  value={nin}
                  onChangeText={(t) => setNin(t.replace(/[^0-9]/g, ''))}
                />

                <View style={styles.hintBox}>
                  <Lock size={13} color={theme.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                  <Text style={[styles.hintText, { color: theme.muted }]}>
                    Your NIN is recorded securely and checked to upgrade your account to Tier 2.
                  </Text>
                </View>
              </View>
            )}

            {method === 'manual' && (
              <View>
                <Text style={[styles.label, { color: theme.text }]}>Full Name</Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      borderColor: theme.border,
                      color: theme.text,
                      backgroundColor: theme.inputBg,
                    },
                  ]}
                  placeholder="Chinedu Okafor"
                  placeholderTextColor={theme.placeholder}
                  autoCapitalize="words"
                  value={fullName}
                  onChangeText={setFullName}
                />

                <Text style={[styles.label, { color: theme.text }]}>Date of Birth (YYYY-MM-DD)</Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      borderColor: theme.border,
                      color: theme.text,
                      backgroundColor: theme.inputBg,
                    },
                  ]}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={theme.placeholder}
                  autoCapitalize="none"
                  value={dob}
                  onChangeText={setDob}
                />

                <View style={styles.hintBox}>
                  <Lock size={13} color={theme.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                  <Text style={[styles.hintText, { color: theme.muted }]}>
                    An admin will audit your documentation manually within 24 hours.
                  </Text>
                </View>
              </View>
            )}

            <TouchableOpacity
              activeOpacity={0.85}
              disabled={!canSubmit}
              onPress={submit}
              style={{ marginTop: 16 }}
            >
              <LinearGradient
                colors={canSubmit ? palette.primaryGradient : (theme.isDark ? ['#334155', '#1e293b'] : ['#cbd5e1', '#94a3b8'])}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.submit}
              >
                {busy ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Text style={styles.submitText}>
                      {method === 'bvn' ? 'Verify BVN Instantly' : method === 'nin' ? 'Submit NIN Verification' : 'Submit for Review'}
                    </Text>
                    <ArrowRight size={17} color="#ffffff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </GlassCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 16 },

  statusCard: {
    padding: 18,
    borderRadius: 22,
    marginBottom: 20,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statusIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusTierLabel: {
    fontSize: 12,
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statusTierValue: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginTop: 2,
  },
  divider: {
    height: 1,
    marginVertical: 14,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  statusLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  badgeWrap: {},
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
  },

  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
    marginBottom: 10,
  },
  methodsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  methodTab: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 16,
    alignItems: 'center',
  },
  methodTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 6,
    letterSpacing: -0.2,
  },
  methodSub: {
    fontSize: 10,
    fontWeight: '500',
    marginTop: 2,
  },

  formCard: {
    padding: 20,
    borderRadius: 22,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
    marginTop: 4,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 15,
    marginBottom: 12,
  },
  hintBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    marginBottom: 6,
  },
  hintText: {
    fontSize: 11,
    lineHeight: 16,
    flex: 1,
  },
  submit: {
    flexDirection: 'row',
    height: 50,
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
});
