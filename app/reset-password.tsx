// app/reset-password.tsx
// Set a new password using the reset token from the email link.
// Token is passed as a query param: /reset-password?token=xxx

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTheme, palette } from '../lib/theme';
import { API_BASE } from '../lib/config';
import { ScreenBackground } from '../lib/components/ScreenBackground';
import { AppHeader } from '../lib/components/AppHeader';
import { GlassCard } from '../lib/components/GlassCard';
import { LinearGradient } from 'expo-linear-gradient';
import { Eye, EyeOff, CheckCircle2, Link } from 'lucide-react-native';

export default function ResetPasswordScreen() {
  const theme = useTheme();
  const { token } = useLocalSearchParams<{ token: string }>();

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const handleReset = async () => {
    if (!token) {
      Alert.alert('Invalid link', 'This reset link is invalid or missing a token.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Too short', 'Password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      Alert.alert('Mismatch', 'Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/reset_password.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password, confirm_password: confirm }),
      });
      const data = await res.json();
      if (data.success) {
        setDone(true);
      } else {
        Alert.alert('Failed', data.message || 'Reset failed. The token may have expired.');
      }
    } catch (e) {
      Alert.alert('Error', 'Could not reset password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const borderColor = theme.isDark ? '#334155' : '#e2e8f0';

  if (!token) {
    return (
      <ScreenBackground>
        <AppHeader title="Reset Password" />
        <View style={styles.inner}>
          <GlassCard style={{ padding: 32, alignItems: 'center' }}>
            <Link size={48} color={theme.danger} strokeWidth={1.8} style={{ marginBottom: 12 }} />
            <Text style={[styles.title, { color: theme.text, textAlign: 'center' }]}>Invalid Reset Link</Text>
            <Text style={[styles.subtitle, { color: theme.muted, textAlign: 'center' }]}>
              This password reset link is invalid or has expired.
            </Text>
            <LinearGradient
              colors={theme.isDark ? palette.primaryGradientDark : palette.primaryGradientLight}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[styles.gradientButton, { marginTop: 20 }]}
            >
              <TouchableOpacity onPress={() => router.replace('/forgot-password')} style={styles.gradientInner}>
                <Text style={styles.gradientButtonText}>Request New Link</Text>
              </TouchableOpacity>
            </LinearGradient>
          </GlassCard>
        </View>
      </ScreenBackground>
    );
  }

  return (
    <ScreenBackground>
      <AppHeader title="Reset Password" />
      <View style={styles.inner}>
        {done ? (
          <GlassCard style={{ padding: 24, alignItems: 'center' }}>
            <CheckCircle2 size={48} color={theme.success} strokeWidth={1.8} style={{ marginBottom: 12 }} />
            <Text style={[styles.successTitle, { color: theme.success }]}>Password Reset</Text>
            <Text style={[styles.successText, { color: theme.muted }]}>
              Your password has been updated successfully. You can now log in with your new password.
            </Text>
            <LinearGradient
              colors={theme.isDark ? palette.primaryGradientDark : palette.primaryGradientLight}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[styles.gradientButton, { marginTop: 16 }]}
            >
              <TouchableOpacity onPress={() => router.replace('/login')} style={styles.gradientInner}>
                <Text style={styles.gradientButtonText}>Go to Login</Text>
              </TouchableOpacity>
            </LinearGradient>
          </GlassCard>
        ) : (
          <GlassCard style={{ padding: 24 }}>
            <Text style={[styles.title, { color: theme.text }]}>Set New Password</Text>
            <Text style={[styles.subtitle, { color: theme.muted }]}>
              Enter your new password below. This link expires in 1 hour.
            </Text>

            <Text style={[styles.label, { color: theme.text }]}>New Password</Text>
            <View style={styles.passwordContainer}>
              <TextInput
                style={[styles.input, { flex: 1, borderColor, backgroundColor: theme.surface, color: theme.text }]}
                placeholder="Min. 6 characters"
                placeholderTextColor={theme.muted}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                autoFocus
              />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.passwordToggle}>
                {showPassword ? <EyeOff size={20} color={theme.text} strokeWidth={1.8} /> : <Eye size={20} color={theme.text} strokeWidth={1.8} />}
              </TouchableOpacity>
            </View>

            <Text style={[styles.label, { color: theme.text }]}>Confirm New Password</Text>
            <View style={styles.passwordContainer}>
              <TextInput
                style={[styles.input, { flex: 1, borderColor, backgroundColor: theme.surface, color: theme.text }]}
                placeholder="Re-enter password"
                placeholderTextColor={theme.muted}
                secureTextEntry={!showConfirm}
                value={confirm}
                onChangeText={setConfirm}
              />
              <TouchableOpacity onPress={() => setShowConfirm(!showConfirm)} style={styles.passwordToggle}>
                {showConfirm ? <EyeOff size={20} color={theme.text} strokeWidth={1.8} /> : <Eye size={20} color={theme.text} strokeWidth={1.8} />}
              </TouchableOpacity>
            </View>

            <LinearGradient
              colors={theme.isDark ? palette.primaryGradientDark : palette.primaryGradientLight}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[styles.gradientButton, loading && { opacity: 0.6 }]}
            >
              <TouchableOpacity onPress={handleReset} disabled={loading} style={styles.gradientInner}>
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.gradientButtonText}>Reset Password</Text>
                )}
              </TouchableOpacity>
            </LinearGradient>
          </GlassCard>
        )}
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  inner: { flex: 1, padding: 24, justifyContent: 'center' },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 8 },
  subtitle: { fontSize: 14, lineHeight: 20, marginBottom: 20 },
  label: { fontSize: 13, fontWeight: '700', marginBottom: 6 },
  input: {
    height: 52,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  passwordToggle: { padding: 8 },
  gradientButton: {
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 8,
  },
  gradientInner: {
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gradientButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  successTitle: { fontSize: 18, fontWeight: '700', marginBottom: 8, textAlign: 'center' },
  successText: { fontSize: 14, textAlign: 'center', lineHeight: 20, marginBottom: 4 },
});
