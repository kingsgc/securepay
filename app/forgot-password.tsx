// app/forgot-password.tsx
// Request a password reset link via email.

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
import { router } from 'expo-router';
import { useTheme, palette } from '../lib/theme';
import { API_BASE } from '../lib/config';
import { ScreenBackground } from '../lib/components/ScreenBackground';
import { AppHeader } from '../lib/components/AppHeader';
import { GlassCard } from '../lib/components/GlassCard';
import { LinearGradient } from 'expo-linear-gradient';
import { Mail, CheckCircle2 } from 'lucide-react-native';

export default function ForgotPasswordScreen() {
  const theme = useTheme();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async () => {
    const trimmed = email.trim();
    if (!trimmed || !/\S+@\S+\.\S+/.test(trimmed)) {
      Alert.alert('Invalid email', 'Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/forgot_password.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmed }),
      });
      const data = await res.json();
      // Always show success to prevent email enumeration.
      setSent(true);
    } catch (e) {
      Alert.alert('Error', 'Could not send reset link. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const borderColor = theme.isDark ? '#334155' : '#e2e8f0';

  return (
    <ScreenBackground>
      <AppHeader title="Forgot Password" />
      <View style={styles.inner}>
        {sent ? (
          <GlassCard style={styles.cardPadded}>
            <CheckCircle2 size={48} color={theme.success} strokeWidth={1.8} style={{ alignSelf: 'center', marginBottom: 12 }} />
            <Text style={[styles.successTitle, { color: theme.success }]}>Check your inbox</Text>
            <Text style={[styles.successText, { color: theme.muted }]}>
              If an account with that email exists, a password reset link has been sent. Check your inbox and spam folder.
            </Text>
            <LinearGradient
              colors={theme.isDark ? palette.primaryGradientDark : palette.primaryGradientLight}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[styles.gradientButton, { marginTop: 16 }]}
            >
              <TouchableOpacity onPress={() => router.replace('/login')} style={styles.gradientInner}>
                <Text style={styles.gradientButtonText}>Back to Login</Text>
              </TouchableOpacity>
            </LinearGradient>
          </GlassCard>
        ) : (
          <GlassCard style={styles.cardPadded}>
            <Mail size={36} color={theme.primary} strokeWidth={1.8} style={{ alignSelf: 'center', marginBottom: 12 }} />
            <Text style={[styles.title, { color: theme.text }]}>Forgot Password?</Text>
            <Text style={[styles.subtitle, { color: theme.muted }]}>
              Enter your email address and we'll send you a link to reset your password.
            </Text>
            <Text style={[styles.label, { color: theme.text }]}>Email Address</Text>
            <TextInput
              style={[styles.input, { borderColor, backgroundColor: theme.surface, color: theme.text }]}
              placeholder="you@example.com"
              placeholderTextColor={theme.muted}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              autoFocus
            />
            <LinearGradient
              colors={theme.isDark ? palette.primaryGradientDark : palette.primaryGradientLight}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[styles.gradientButton, loading && { opacity: 0.6 }]}
            >
              <TouchableOpacity onPress={handleSubmit} disabled={loading} style={styles.gradientInner}>
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.gradientButtonText}>Send Reset Link</Text>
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
  container: { flex: 1 },
  inner: { flex: 1, padding: 24, justifyContent: 'center' },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 8, textAlign: 'center' },
  subtitle: { fontSize: 14, lineHeight: 20, marginBottom: 20, textAlign: 'center' },
  label: { fontSize: 13, fontWeight: '700', marginBottom: 6 },
  input: {
    height: 52,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    marginBottom: 20,
  },
  gradientButton: {
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 4,
  },
  gradientInner: {
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gradientButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  cardPadded: { padding: 24 },
  successTitle: { fontSize: 18, fontWeight: '700', marginBottom: 8, textAlign: 'center' },
  successText: { fontSize: 14, textAlign: 'center', lineHeight: 20, marginBottom: 4 },
});
