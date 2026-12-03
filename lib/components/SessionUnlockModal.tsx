// lib/components/SessionUnlockModal.tsx
import React, { useState, useEffect, useContext, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Alert,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import {
  ScanFace,
  Fingerprint,
  Lock,
  Eye,
  EyeOff,
  LogOut,
  KeyRound,
  Delete,
  ShieldCheck,
} from 'lucide-react-native';
import { AuthContext } from '../AuthContext';
import { biometricService, BiometricStatus } from '../BiometricService';
import { useTheme, palette } from '../theme';
import { GlassCard } from './GlassCard';
import { API_BASE } from '../config';

export const SessionUnlockModal: React.FC = () => {
  const { isLocked, unlockSession, setToken, user, token } = useContext(AuthContext);
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const [bioStatus, setBioStatus] = useState<BiometricStatus | null>(null);
  const [pin, setPin] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Check biometric capability
  useEffect(() => {
    biometricService.getStatus().then(setBioStatus);
  }, []);

  // Attempt biometric unlock
  const attemptBiometric = useCallback(async () => {
    if (!bioStatus?.available) return;
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const promptLabel =
        bioStatus.biometricType === 'Face ID'
          ? 'Use Face ID to unlock SecurePay'
          : 'Use your fingerprint to unlock SecurePay';

      const ok = await biometricService.promptBiometric(promptLabel);
      if (ok) {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        unlockSession();
      }
    } catch {
      // Ignored - fallback to PIN/password
    }
  }, [bioStatus, unlockSession]);

  // Auto-prompt biometrics when locked modal appears
  useEffect(() => {
    if (isLocked && bioStatus?.available) {
      const timer = setTimeout(() => {
        attemptBiometric();
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [isLocked, bioStatus?.available, attemptBiometric]);

  // Handle PIN input
  const handlePressDigit = async (digit: string) => {
    if (pin.length >= 4) return;
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const nextPin = pin + digit;
    setPin(nextPin);

    if (nextPin.length === 4) {
      verifyPin(nextPin);
    }
  };

  const handleDeleteDigit = async () => {
    if (pin.length > 0) {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setPin(pin.slice(0, -1));
    }
  };

  const verifyPin = async (enteredPin: string) => {
    setLoading(true);
    try {
      // 1. Check if stored keychain PIN matches
      const secureTxnPin = await biometricService.getSecureTransactionPin();
      const secureLockPin = await biometricService.getLockPin();

      if (
        (secureTxnPin && secureTxnPin === enteredPin) ||
        (secureLockPin && secureLockPin === enteredPin)
      ) {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setPin('');
        unlockSession();
        return;
      }

      // 2. Fallback: verify against backend transaction PIN endpoint if token exists
      if (token) {
        const res = await fetch(`${API_BASE}/auth/transaction_pin.php`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ action: 'verify', pin: enteredPin }),
        });
        const data = await res.json();
        if (data.success) {
          // Cache in secure store for fast subsequent unlocks
          await biometricService.saveSecureTransactionPin(enteredPin);
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          setPin('');
          unlockSession();
          return;
        }
      }

      // If neither matched
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Incorrect PIN', 'The PIN entered is invalid. Please try again.');
      setPin('');
    } catch {
      Alert.alert('Verification Error', 'Unable to verify PIN. Please try again.');
      setPin('');
    } finally {
      setLoading(false);
    }
  };

  // Password Unlock Fallback
  const handlePasswordUnlock = async () => {
    if (!password.trim()) {
      Alert.alert('Password required', 'Please enter your account password.');
      return;
    }
    setLoading(true);
    try {
      const identifier = user?.email || user?.phone;
      if (!identifier) {
        setShowPasswordModal(false);
        handleSwitchAccount();
        return;
      }

      const res = await fetch(`${API_BASE}/auth/login.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (data.success && data.data?.token) {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setPassword('');
        setShowPasswordModal(false);
        unlockSession();
      } else {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        Alert.alert('Unlock Failed', data.message || 'Incorrect password.');
      }
    } catch (e) {
      Alert.alert('Error', String(e));
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchAccount = async () => {
    Alert.alert(
      'Switch Account',
      'Are you sure you want to sign out and switch accounts?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            await setToken(null);
            unlockSession();
            router.replace('/login');
          },
        },
      ]
    );
  };

  if (!isLocked) return null;

  const displayName = user?.full_name || 'SecurePay User';
  const initial = displayName.charAt(0).toUpperCase();
  const subText = user?.email || user?.phone || 'Session Protected';

  const isIosFaceId = Platform.OS === 'ios' && bioStatus?.biometricType === 'Face ID';
  const BiometricIcon = isIosFaceId ? ScanFace : Fingerprint;
  const bioLabel = isIosFaceId ? 'Face ID' : 'Fingerprint';

  return (
    <Modal visible={isLocked} animationType="fade" transparent={false}>
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        {/* Ambient Glow Gradient */}
        <LinearGradient
          colors={
            theme.isDark
              ? ['rgba(37, 99, 235, 0.20)', 'rgba(124, 58, 237, 0.12)', 'transparent']
              : ['rgba(37, 99, 235, 0.12)', 'rgba(124, 58, 237, 0.06)', 'transparent']
          }
          style={styles.ambientGlow}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 0.7 }}
        />

        <View style={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20 }]}>
          {/* Top Brand Pill */}
          <View style={[styles.brandPill, { backgroundColor: theme.surfaceElevated, borderColor: theme.border }]}>
            <ShieldCheck size={14} color={theme.primary} strokeWidth={2} />
            <Text style={[styles.brandPillText, { color: theme.text }]}>Secure Session</Text>
          </View>

          {/* User Profile Avatar Card */}
          <View style={styles.userSection}>
            <LinearGradient
              colors={['#2563eb', '#7c3aed']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.avatarRing}
            >
              <View style={[styles.avatarInner, { backgroundColor: theme.surfaceElevated }]}>
                <Text style={styles.avatarLetter}>{initial}</Text>
              </View>
            </LinearGradient>
            <Text style={[styles.welcomeTitle, { color: theme.text }]}>Welcome back,</Text>
            <Text style={[styles.userName, { color: theme.text }]} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={[styles.userSub, { color: theme.muted }]}>{subText}</Text>
          </View>

          {/* PIN Indicator Dots */}
          <View style={styles.dotsSection}>
            <Text style={[styles.pinPromptText, { color: theme.muted }]}>
              Enter 4-digit PIN to unlock
            </Text>
            <View style={styles.dotsRow}>
              {[0, 1, 2, 3].map((index) => {
                const filled = pin.length > index;
                return (
                  <View
                    key={index}
                    style={[
                      styles.dot,
                      {
                        borderColor: filled ? theme.primary : theme.border,
                        backgroundColor: filled ? theme.primary : 'transparent',
                      },
                    ]}
                  />
                );
              })}
            </View>
            {loading && (
              <ActivityIndicator
                size="small"
                color={theme.primary}
                style={{ marginTop: 12 }}
              />
            )}
          </View>

          {/* Numeric Keypad */}
          <View style={styles.keypad}>
            {[
              ['1', '2', '3'],
              ['4', '5', '6'],
              ['7', '8', '9'],
            ].map((row, rIdx) => (
              <View key={rIdx} style={styles.keypadRow}>
                {row.map((digit) => (
                  <TouchableOpacity
                    key={digit}
                    onPress={() => handlePressDigit(digit)}
                    activeOpacity={0.65}
                    style={[
                      styles.keypadBtn,
                      {
                        backgroundColor: theme.isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
                        borderColor: theme.borderSubtle,
                      },
                    ]}
                  >
                    <Text style={[styles.keypadDigit, { color: theme.text }]}>{digit}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ))}

            {/* Bottom Keypad Row: Biometric, 0, Backspace */}
            <View style={styles.keypadRow}>
              {bioStatus?.available ? (
                <TouchableOpacity
                  onPress={attemptBiometric}
                  activeOpacity={0.7}
                  style={[
                    styles.keypadBtn,
                    styles.bioKeypadBtn,
                    {
                      backgroundColor: theme.isDark ? 'rgba(37, 99, 235, 0.18)' : 'rgba(37, 99, 235, 0.10)',
                      borderColor: theme.primary,
                    },
                  ]}
                >
                  <BiometricIcon size={26} color={theme.primary} strokeWidth={1.9} />
                </TouchableOpacity>
              ) : (
                <View style={styles.keypadBtnPlaceholder} />
              )}

              <TouchableOpacity
                onPress={() => handlePressDigit('0')}
                activeOpacity={0.65}
                style={[
                  styles.keypadBtn,
                  {
                    backgroundColor: theme.isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
                    borderColor: theme.borderSubtle,
                  },
                ]}
              >
                <Text style={[styles.keypadDigit, { color: theme.text }]}>0</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleDeleteDigit}
                activeOpacity={0.7}
                style={[
                  styles.keypadBtn,
                  {
                    backgroundColor: 'transparent',
                    borderColor: 'transparent',
                  },
                ]}
              >
                <Delete size={22} color={theme.muted} strokeWidth={1.8} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Quick Action Alternatives */}
          <View style={styles.bottomActions}>
            <TouchableOpacity
              onPress={() => setShowPasswordModal(true)}
              style={styles.actionLink}
              activeOpacity={0.7}
            >
              <KeyRound size={15} color={theme.primary} strokeWidth={1.8} />
              <Text style={[styles.actionLinkText, { color: theme.primary }]}>
                Unlock with Password
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleSwitchAccount}
              style={styles.actionLink}
              activeOpacity={0.7}
            >
              <LogOut size={15} color={theme.muted} strokeWidth={1.8} />
              <Text style={[styles.actionLinkText, { color: theme.muted }]}>
                Switch Account
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Password Fallback Sheet */}
        <Modal visible={showPasswordModal} animationType="slide" transparent>
          <View style={styles.passwordOverlay}>
            <View
              style={[
                styles.passwordSheet,
                { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.passwordTitle, { color: theme.text }]}>
                Account Password
              </Text>
              <Text style={[styles.passwordDesc, { color: theme.muted }]}>
                Enter your password to unlock your SecurePay session.
              </Text>

              <View
                style={[
                  styles.passwordInputContainer,
                  { backgroundColor: theme.inputBg, borderColor: theme.border },
                ]}
              >
                <Lock size={18} color={theme.muted} strokeWidth={1.8} />
                <TextInput
                  style={[styles.passwordInput, { color: theme.text }]}
                  placeholder="Enter your password"
                  placeholderTextColor={theme.placeholder}
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                  {showPassword ? (
                    <EyeOff size={18} color={theme.muted} strokeWidth={1.8} />
                  ) : (
                    <Eye size={18} color={theme.muted} strokeWidth={1.8} />
                  )}
                </TouchableOpacity>
              </View>

              <View style={styles.passwordActions}>
                <TouchableOpacity
                  onPress={() => {
                    setShowPasswordModal(false);
                    setPassword('');
                  }}
                  style={[styles.modalCancelBtn, { borderColor: theme.border }]}
                >
                  <Text style={[styles.modalCancelText, { color: theme.muted }]}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handlePasswordUnlock}
                  disabled={loading}
                  style={styles.modalUnlockBtn}
                >
                  <LinearGradient
                    colors={['#2563eb', '#1d4ed8']}
                    style={styles.modalUnlockGradient}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.modalUnlockText}>Unlock</Text>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  ambientGlow: {
    ...StyleSheet.absoluteFillObject,
    height: '60%',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 28,
  },
  brandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  brandPillText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  userSection: {
    alignItems: 'center',
    marginTop: 8,
  },
  avatarRing: {
    width: 78,
    height: 78,
    borderRadius: 39,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    shadowColor: '#2563eb',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  avatarInner: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    fontSize: 28,
    fontWeight: '800',
    color: '#ffffff',
  },
  welcomeTitle: {
    fontSize: 14,
    fontWeight: '500',
    opacity: 0.8,
  },
  userName: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginTop: 2,
    marginBottom: 4,
  },
  userSub: {
    fontSize: 13,
    fontWeight: '500',
  },
  dotsSection: {
    alignItems: 'center',
    marginVertical: 12,
  },
  pinPromptText: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 14,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 16,
    alignItems: 'center',
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
  },
  keypad: {
    width: '100%',
    maxWidth: 290,
    gap: 12,
  },
  keypadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  keypadBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  bioKeypadBtn: {
    borderWidth: 1.5,
  },
  keypadBtnPlaceholder: {
    width: 72,
    height: 72,
  },
  keypadDigit: {
    fontSize: 26,
    fontWeight: '600',
  },
  bottomActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 8,
    marginTop: 10,
  },
  actionLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  actionLinkText: {
    fontSize: 13,
    fontWeight: '700',
  },
  passwordOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    padding: 24,
  },
  passwordSheet: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  passwordTitle: {
    fontSize: 19,
    fontWeight: '800',
    marginBottom: 6,
  },
  passwordDesc: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 18,
  },
  passwordInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 50,
    gap: 10,
    marginBottom: 20,
  },
  passwordInput: {
    flex: 1,
    fontSize: 15,
  },
  passwordActions: {
    flexDirection: 'row',
    gap: 12,
  },
  modalCancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    fontSize: 14,
    fontWeight: '700',
  },
  modalUnlockBtn: {
    flex: 1.3,
    height: 48,
    borderRadius: 14,
    overflow: 'hidden',
  },
  modalUnlockGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalUnlockText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
});
