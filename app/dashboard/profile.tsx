// app/dashboard/profile.tsx
// Profile & Security Suite — Personal Details, Change Password, Transaction PIN, Trust KYC, and Logout.

import React, { useContext, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Switch,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  User,
  ShieldCheck,
  Fingerprint,
  ScanFace,
  KeyRound,
  Lock,
  Bell,
  LogOut,
  ChevronRight,
  UserPen,
  X,
} from 'lucide-react-native';
import { AuthContext } from '../../lib/AuthContext';
import { useTheme, palette } from '../../lib/theme';
import { biometricService, BiometricStatus } from '../../lib/BiometricService';
import { AuthSecurityService, type KycTier } from '../../lib/api';
import { ScreenBackground } from '../../lib/components/ScreenBackground';
import { AppHeader } from '../../lib/components/AppHeader';
import { GlassCard } from '../../lib/components/GlassCard';
import { LinearGradient } from 'expo-linear-gradient';
import { Sparkles, ArrowRight } from 'lucide-react-native';

const TIER_LABELS: Record<KycTier, string> = {
  none: 'Not verified',
  tier_1: 'Tier 1 · BVN verified',
  tier_2: 'Tier 2 · Trusted',
  tier_3: 'Tier 3 · Premium',
};

export default function ProfileScreen() {
  const { token, user, setToken, refreshUser } = useContext(AuthContext);
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const profile: Record<string, unknown> = user ?? {};
  const tier = ((profile.kyc_tier as KycTier) ?? 'none') as KycTier;
  const trustBadge = Boolean(profile.trust_badge);

  // Security modals state
  const [modalType, setModalType] = useState<'profile' | 'password' | 'pin' | null>(null);
  const [busy, setBusy] = useState(false);

  // Edit Profile Form
  const [editName, setEditName] = useState(String(profile.full_name ?? ''));
  const [editPhone, setEditPhone] = useState(String(profile.phone ?? ''));

  // Change Password Form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Transaction PIN Form
  const [pinEnabled, setPinEnabled] = useState(Boolean(profile.pin_enabled));
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');

  const [bioStatus, setBioStatus] = useState<BiometricStatus | null>(null);
  const [bioLoginEnabled, setBioLoginEnabled] = useState(true);
  const [bioTxnEnabled, setBioTxnEnabled] = useState(false);

  useEffect(() => {
    biometricService.getStatus().then(setBioStatus);
    biometricService.isBiometricLoginEnabled().then(setBioLoginEnabled);
    biometricService.isBiometricTransactionEnabled().then(setBioTxnEnabled);
    if (token) {
      AuthSecurityService.getPinStatus(token)
        .then((s) => setPinEnabled(s.pin_enabled))
        .catch(() => {});
    }
  }, [token]);

  const toggleBioLogin = async (val: boolean) => {
    setBioLoginEnabled(val);
    await biometricService.setBiometricLoginEnabled(val);
  };

  const toggleBioTxn = async (val: boolean) => {
    if (val) {
      const securePin = await biometricService.getSecureTransactionPin();
      if (!securePin) {
        Alert.alert(
          'Transaction PIN Required',
          'Please set your 4-digit Transaction PIN first so it can be securely linked with ' +
            (bioStatus?.biometricType === 'Face ID' ? 'Face ID' : 'Fingerprint') +
            '.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Set PIN', onPress: () => openModal('pin') },
          ]
        );
        return;
      }
      const bioLabel = bioStatus?.biometricType === 'Face ID' ? 'Face ID' : 'Fingerprint';
      const ok = await biometricService.promptBiometric(`Enable ${bioLabel} for transactions`);
      if (ok) {
        setBioTxnEnabled(true);
        await biometricService.setBiometricTransactionEnabled(true);
      }
    } else {
      setBioTxnEnabled(false);
      await biometricService.setBiometricTransactionEnabled(false);
    }
  };

  const openModal = (type: 'profile' | 'password' | 'pin') => {
    if (type === 'profile') {
      setEditName(String(user?.full_name ?? ''));
      setEditPhone(String(user?.phone ?? ''));
    } else if (type === 'password') {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } else if (type === 'pin') {
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
    }
    setModalType(type);
  };

  const handleUpdateProfile = async () => {
    if (!token) return;
    if (!editName.trim()) {
      Alert.alert('Required', 'Please enter your full name.');
      return;
    }
    setBusy(true);
    try {
      await AuthSecurityService.updateProfile(token, {
        full_name: editName.trim(),
        phone: editPhone.trim(),
      });
      await refreshUser(token);
      setModalType(null);
      Alert.alert('Success', 'Profile updated successfully.');
    } catch (e) {
      Alert.alert('Failed', e instanceof Error ? e.message : 'Could not update profile.');
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async () => {
    if (!token) return;
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert('Required', 'Please fill in all password fields.');
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert('Invalid', 'New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Mismatch', 'New password and confirmation do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await AuthSecurityService.changePassword(token, {
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      await setToken(res.token);
      setModalType(null);
      Alert.alert('Success', 'Password updated successfully.');
    } catch (e) {
      Alert.alert('Failed', e instanceof Error ? e.message : 'Could not change password.');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePin = async () => {
    if (!token) return;
    if (pinEnabled && (!currentPin || currentPin.length !== 4)) {
      Alert.alert('Required', 'Please enter your current 4-digit PIN.');
      return;
    }
    if (newPin.length !== 4 || !/^\d{4}$/.test(newPin)) {
      Alert.alert('Invalid', 'New PIN must be exactly 4 digits.');
      return;
    }
    if (newPin !== confirmPin) {
      Alert.alert('Mismatch', 'PIN confirmation does not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await AuthSecurityService.setPin(token, {
        pin: newPin,
        current_pin: pinEnabled ? currentPin : undefined,
      });
      setPinEnabled(res.pin_enabled);
      if (token) await refreshUser(token);
      await biometricService.saveSecureTransactionPin(newPin);
      setBioTxnEnabled(true);
      setModalType(null);
      Alert.alert('Success', pinEnabled ? 'Transaction PIN updated successfully.' : 'Transaction PIN created successfully.');
    } catch (e) {
      Alert.alert('Failed', e instanceof Error ? e.message : 'Could not update PIN.');
    } finally {
      setBusy(false);
    }
  };

  const logout = () => {
    Alert.alert('Log out', 'Are you sure you want to sign out of SecurePay?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: async () => {
          await setToken(null);
          router.replace('/login');
        },
      },
    ]);
  };

  const userName = String(profile.full_name ?? profile.name ?? 'User');
  const userInitials = userName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join('') || 'U';

  return (
    <ScreenBackground>
      <AppHeader
        title="Profile & Settings"
        subtitle="Account & Security"
        showBack={false}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 96 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* User Profile Card */}
        <GlassCard elevated style={styles.profileCard}>
          <LinearGradient
            colors={
              theme.isDark
                ? ['rgba(37, 99, 235, 0.22)', 'rgba(124, 58, 237, 0.12)', 'rgba(15, 23, 42, 0.75)']
                : ['rgba(37, 99, 235, 0.12)', 'rgba(124, 58, 237, 0.06)', 'rgba(255, 255, 255, 0.90)']
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.profileGradient}
          >
            <View style={styles.profileHeader}>
              <View
                style={[
                  styles.avatarCircle,
                  {
                    backgroundColor: theme.isDark
                      ? 'rgba(59, 130, 246, 0.28)'
                      : 'rgba(37, 99, 235, 0.16)',
                    borderColor: theme.primary,
                  },
                ]}
              >
                <Text style={[styles.avatarText, { color: theme.primary }]}>{userInitials}</Text>
              </View>

              <View style={{ flex: 1, marginLeft: 14 }}>
                <Text style={[styles.name, { color: theme.text }]}>{userName}</Text>
                <Text style={[styles.detail, { color: theme.muted }]}>{String(profile.email ?? '—')}</Text>
                {profile.phone ? (
                  <Text style={[styles.detail, { color: theme.muted }]}>{String(profile.phone)}</Text>
                ) : null}
              </View>

              <TouchableOpacity
                style={[
                  styles.editBtn,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                  },
                ]}
                onPress={() => openModal('profile')}
                activeOpacity={0.7}
              >
                <UserPen size={16} color={theme.primary} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
              </TouchableOpacity>
            </View>

            {trustBadge ? (
              <View
                style={[
                  styles.trustBadgeRow,
                  {
                    backgroundColor: theme.isDark
                      ? 'rgba(16, 185, 129, 0.18)'
                      : 'rgba(5, 150, 105, 0.12)',
                    borderColor: theme.isDark
                      ? 'rgba(16, 185, 129, 0.38)'
                      : 'rgba(5, 150, 105, 0.28)',
                  },
                ]}
              >
                <ShieldCheck size={14} color={theme.success} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                <Text style={[styles.badgeText, { color: theme.success }]}>
                  Verified & Trusted Escrow Member
                </Text>
              </View>
            ) : (
              <View
                style={[
                  styles.trustBadgeRow,
                  {
                    backgroundColor: theme.isDark
                      ? 'rgba(245, 158, 11, 0.14)'
                      : 'rgba(217, 119, 6, 0.08)',
                    borderColor: theme.isDark
                      ? 'rgba(245, 158, 11, 0.30)'
                      : 'rgba(217, 119, 6, 0.20)',
                  },
                ]}
              >
                <Sparkles size={13} color={theme.warning} strokeWidth={2} />
                <Text style={[styles.badgeText, { color: theme.warning }]}>
                  Basic Member · Verify identity for instant trust
                </Text>
              </View>
            )}
          </LinearGradient>
        </GlassCard>

        {/* Verification Section */}
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Verification & Trust</Text>
        <GlassCard
          style={styles.menuRow}
          onPress={() => router.push('/dashboard/kyc')}
        >
          <View
            style={[
              styles.menuIconCircle,
              {
                backgroundColor: theme.isDark
                  ? 'rgba(59, 130, 246, 0.16)'
                  : 'rgba(37, 99, 235, 0.10)',
              },
            ]}
          >
            <Fingerprint size={20} color={theme.primary} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
          </View>
          <View style={styles.menuTextContainer}>
            <Text style={[styles.menuTitle, { color: theme.text }]}>Identity Verification (KYC)</Text>
            <Text style={[styles.menuSub, { color: theme.muted }]}>{TIER_LABELS[tier] ?? tier}</Text>
          </View>
          <ChevronRight size={18} color={theme.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
        </GlassCard>

        {/* Security Section */}
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Security Suite</Text>

        {bioStatus?.available && (
          <>
            <GlassCard style={styles.menuRow}>
              <View
                style={[
                  styles.menuIconCircle,
                  {
                    backgroundColor: theme.isDark
                      ? 'rgba(37, 99, 235, 0.16)'
                      : 'rgba(37, 99, 235, 0.10)',
                  },
                ]}
              >
                {Platform.OS === 'ios' && bioStatus.biometricType === 'Face ID' ? (
                  <ScanFace size={20} color={theme.primary} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                ) : (
                  <Fingerprint size={20} color={theme.primary} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                )}
              </View>
              <View style={styles.menuTextContainer}>
                <Text style={[styles.menuTitle, { color: theme.text }]}>
                  {bioStatus.biometricType === 'Face ID' ? 'Face ID' : 'Fingerprint'} App Lock
                </Text>
                <Text style={[styles.menuSub, { color: theme.muted }]}>
                  Unlock instantly when returning to app
                </Text>
              </View>
              <Switch
                value={bioLoginEnabled}
                onValueChange={toggleBioLogin}
                trackColor={{ false: theme.border, true: theme.primary }}
                thumbColor="#ffffff"
              />
            </GlassCard>

            <GlassCard style={styles.menuRow}>
              <View
                style={[
                  styles.menuIconCircle,
                  {
                    backgroundColor: theme.isDark
                      ? 'rgba(16, 185, 129, 0.16)'
                      : 'rgba(5, 150, 105, 0.10)',
                  },
                ]}
              >
                {Platform.OS === 'ios' && bioStatus.biometricType === 'Face ID' ? (
                  <ScanFace size={20} color={theme.success} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                ) : (
                  <Fingerprint size={20} color={theme.success} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                )}
              </View>
              <View style={styles.menuTextContainer}>
                <Text style={[styles.menuTitle, { color: theme.text }]}>
                  {bioStatus.biometricType === 'Face ID' ? 'Face ID' : 'Fingerprint'} Transactions
                </Text>
                <Text style={[styles.menuSub, { color: theme.muted }]}>
                  Authorize withdrawals with biometrics
                </Text>
              </View>
              <Switch
                value={bioTxnEnabled}
                onValueChange={toggleBioTxn}
                trackColor={{ false: theme.border, true: theme.primary }}
                thumbColor="#ffffff"
              />
            </GlassCard>
          </>
        )}

        <GlassCard
          style={styles.menuRow}
          onPress={() => openModal('pin')}
        >
          <View
            style={[
              styles.menuIconCircle,
              {
                backgroundColor: theme.isDark
                  ? 'rgba(245, 158, 11, 0.16)'
                  : 'rgba(217, 119, 6, 0.10)',
              },
            ]}
          >
            <KeyRound size={20} color={theme.warning} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
          </View>
          <View style={styles.menuTextContainer}>
            <Text style={[styles.menuTitle, { color: theme.text }]}>Transaction PIN</Text>
            <Text style={[styles.menuSub, { color: theme.muted }]}>
              {pinEnabled ? '4-digit PIN enabled for withdrawals' : 'Set a 4-digit PIN'}
            </Text>
          </View>
          <ChevronRight size={18} color={theme.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
        </GlassCard>

        <GlassCard
          style={styles.menuRow}
          onPress={() => openModal('password')}
        >
          <View
            style={[
              styles.menuIconCircle,
              {
                backgroundColor: theme.isDark
                  ? 'rgba(139, 92, 246, 0.16)'
                  : 'rgba(124, 58, 237, 0.10)',
              },
            ]}
          >
            <Lock size={20} color="#8b5cf6" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
          </View>
          <View style={styles.menuTextContainer}>
            <Text style={[styles.menuTitle, { color: theme.text }]}>Update Password</Text>
            <Text style={[styles.menuSub, { color: theme.muted }]}>Change your account sign-in password</Text>
          </View>
          <ChevronRight size={18} color={theme.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
        </GlassCard>

        {/* Preferences Section */}
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Preferences</Text>
        <GlassCard
          style={styles.menuRow}
          onPress={() => router.push('/dashboard/notifications')}
        >
          <View
            style={[
              styles.menuIconCircle,
              {
                backgroundColor: theme.isDark
                  ? 'rgba(14, 165, 233, 0.16)'
                  : 'rgba(2, 132, 199, 0.10)',
              },
            ]}
          >
            <Bell size={20} color={theme.info} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
          </View>
          <View style={styles.menuTextContainer}>
            <Text style={[styles.menuTitle, { color: theme.text }]}>Notifications</Text>
            <Text style={[styles.menuSub, { color: theme.muted }]}>Alerts, broadcasts & escrow updates</Text>
          </View>
          <ChevronRight size={18} color={theme.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
        </GlassCard>

        {/* Logout Row */}
        <GlassCard
          style={[styles.menuRow, { marginTop: 16 }]}
          onPress={logout}
        >
          <View
            style={[
              styles.menuIconCircle,
              {
                backgroundColor: theme.isDark
                  ? 'rgba(239, 68, 68, 0.16)'
                  : 'rgba(220, 38, 38, 0.10)',
              },
            ]}
          >
            <LogOut size={20} color={theme.danger} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
          </View>
          <View style={styles.menuTextContainer}>
            <Text style={[styles.menuTitle, { color: theme.danger }]}>Log out of account</Text>
            <Text style={[styles.menuSub, { color: theme.muted }]}>End active session</Text>
          </View>
          <ChevronRight size={18} color={theme.danger} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
        </GlassCard>

        {/* MODAL: EDIT PROFILE */}
        <Modal visible={modalType === 'profile'} animationType="slide" transparent>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalSheet, { backgroundColor: theme.surfaceElevated, borderColor: theme.border }]}>
              <View style={styles.modalHeaderRow}>
                <Text style={[styles.modalTitle, { color: theme.text }]}>Edit Profile</Text>
                <TouchableOpacity onPress={() => setModalType(null)} style={styles.modalCloseBtn}>
                  <X size={20} color={theme.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                </TouchableOpacity>
              </View>

              <Text style={[styles.inputLabel, { color: theme.text }]}>Full Name</Text>
              <TextInput
                style={[styles.input, { borderColor: theme.border, backgroundColor: theme.inputBg, color: theme.text }]}
                value={editName}
                onChangeText={setEditName}
                placeholder="Your full name"
                placeholderTextColor={theme.placeholder}
              />

              <Text style={[styles.inputLabel, { color: theme.text }]}>Phone Number</Text>
              <TextInput
                style={[styles.input, { borderColor: theme.border, backgroundColor: theme.inputBg, color: theme.text }]}
                value={editPhone}
                onChangeText={setEditPhone}
                placeholder="+234 800 000 0000"
                placeholderTextColor={theme.placeholder}
                keyboardType="phone-pad"
              />

              <View style={styles.modalActions}>
                <Pressable
                  style={[styles.modalBtn, { backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1 }]}
                  onPress={() => setModalType(null)}
                  disabled={busy}
                >
                  <Text style={[styles.modalCancelText, { color: theme.text }]}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.modalBtn, { backgroundColor: theme.primary }]}
                  onPress={handleUpdateProfile}
                  disabled={busy}
                >
                  {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.modalSaveText}>Save Changes</Text>}
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

        {/* MODAL: UPDATE PASSWORD */}
        <Modal visible={modalType === 'password'} animationType="slide" transparent>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalSheet, { backgroundColor: theme.surfaceElevated, borderColor: theme.border }]}>
              <View style={styles.modalHeaderRow}>
                <Text style={[styles.modalTitle, { color: theme.text }]}>Change Password</Text>
                <TouchableOpacity onPress={() => setModalType(null)} style={styles.modalCloseBtn}>
                  <X size={20} color={theme.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                </TouchableOpacity>
              </View>

              <Text style={[styles.inputLabel, { color: theme.text }]}>Current Password</Text>
              <TextInput
                style={[styles.input, { borderColor: theme.border, backgroundColor: theme.inputBg, color: theme.text }]}
                value={currentPassword}
                onChangeText={setCurrentPassword}
                placeholder="••••••••"
                placeholderTextColor={theme.placeholder}
                secureTextEntry
              />

              <Text style={[styles.inputLabel, { color: theme.text }]}>New Password (min. 6 characters)</Text>
              <TextInput
                style={[styles.input, { borderColor: theme.border, backgroundColor: theme.inputBg, color: theme.text }]}
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="••••••••"
                placeholderTextColor={theme.placeholder}
                secureTextEntry
              />

              <Text style={[styles.inputLabel, { color: theme.text }]}>Confirm New Password</Text>
              <TextInput
                style={[styles.input, { borderColor: theme.border, backgroundColor: theme.inputBg, color: theme.text }]}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="••••••••"
                placeholderTextColor={theme.placeholder}
                secureTextEntry
              />

              <View style={styles.modalActions}>
                <Pressable
                  style={[styles.modalBtn, { backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1 }]}
                  onPress={() => setModalType(null)}
                  disabled={busy}
                >
                  <Text style={[styles.modalCancelText, { color: theme.text }]}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.modalBtn, { backgroundColor: theme.primary }]}
                  onPress={handleChangePassword}
                  disabled={busy}
                >
                  {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.modalSaveText}>Update Password</Text>}
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

        {/* MODAL: TRANSACTION PIN */}
        <Modal visible={modalType === 'pin'} animationType="slide" transparent>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalSheet, { backgroundColor: theme.surfaceElevated, borderColor: theme.border }]}>
              <View style={styles.modalHeaderRow}>
                <Text style={[styles.modalTitle, { color: theme.text }]}>
                  {pinEnabled ? 'Update 4-Digit PIN' : 'Create 4-Digit PIN'}
                </Text>
                <TouchableOpacity onPress={() => setModalType(null)} style={styles.modalCloseBtn}>
                  <X size={20} color={theme.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                </TouchableOpacity>
              </View>

              {pinEnabled && (
                <>
                  <Text style={[styles.inputLabel, { color: theme.text }]}>Current PIN</Text>
                  <TextInput
                    style={[styles.input, { borderColor: theme.border, backgroundColor: theme.inputBg, color: theme.text }]}
                    value={currentPin}
                    onChangeText={(t) => setCurrentPin(t.replace(/[^0-9]/g, ''))}
                    placeholder="••••"
                    placeholderTextColor={theme.placeholder}
                    keyboardType="numeric"
                    maxLength={4}
                    secureTextEntry
                  />
                </>
              )}

              <Text style={[styles.inputLabel, { color: theme.text }]}>New 4-Digit PIN</Text>
              <TextInput
                style={[styles.input, { borderColor: theme.border, backgroundColor: theme.inputBg, color: theme.text }]}
                value={newPin}
                onChangeText={(t) => setNewPin(t.replace(/[^0-9]/g, ''))}
                placeholder="••••"
                placeholderTextColor={theme.placeholder}
                keyboardType="numeric"
                maxLength={4}
                secureTextEntry
              />

              <Text style={[styles.inputLabel, { color: theme.text }]}>Confirm New PIN</Text>
              <TextInput
                style={[styles.input, { borderColor: theme.border, backgroundColor: theme.inputBg, color: theme.text }]}
                value={confirmPin}
                onChangeText={(t) => setConfirmPin(t.replace(/[^0-9]/g, ''))}
                placeholder="••••"
                placeholderTextColor={theme.placeholder}
                keyboardType="numeric"
                maxLength={4}
                secureTextEntry
              />

              <View style={styles.modalActions}>
                <Pressable
                  style={[styles.modalBtn, { backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1 }]}
                  onPress={() => setModalType(null)}
                  disabled={busy}
                >
                  <Text style={[styles.modalCancelText, { color: theme.text }]}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.modalBtn, { backgroundColor: theme.primary }]}
                  onPress={handleSavePin}
                  disabled={busy}
                >
                  {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.modalSaveText}>Save PIN</Text>}
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 16 },
  profileCard: {
    padding: 0,
    borderRadius: 24,
    marginBottom: 20,
    overflow: 'hidden',
  },
  profileGradient: {
    padding: 20,
    borderRadius: 24,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 20,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '800',
  },
  name: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  detail: {
    fontSize: 13,
    marginTop: 2,
  },
  editBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trustBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginTop: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    gap: 6,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
    marginTop: 10,
    marginBottom: 10,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 18,
    marginBottom: 10,
    gap: 12,
  },
  menuIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTextContainer: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  menuSub: {
    fontSize: 12,
    marginTop: 2,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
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
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 15,
    marginBottom: 14,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 10,
  },
  modalBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    fontWeight: '700',
    fontSize: 14,
  },
  modalSaveText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
});
