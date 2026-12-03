import React, { useState, useContext } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ShieldCheck,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Sparkles,
} from 'lucide-react-native';
import { AuthContext } from '../lib/AuthContext';
import { API_BASE } from '../lib/config';
import { useTheme, palette } from '../lib/theme';
import { ScreenBackground } from '../lib/components/ScreenBackground';
import { AppHeader } from '../lib/components/AppHeader';
import { GlassCard } from '../lib/components/GlassCard';

export default function LoginScreen() {
  const { setToken, setUser, refreshUser } = useContext(AuthContext);
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    const identifier = email.trim() || phone.trim();
    if (!identifier || !password) {
      Alert.alert('Missing fields', 'Please enter your email/phone and password.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/login.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      const res2 = await res.json();
      // The API wraps payloads in a `data` envelope: { success, message, data: { user, token } }
      const payload = res2.data ?? {};
      if (res2.success && payload.token) {
        await setToken(payload.token);
        setUser(payload.user ?? null);
        refreshUser(payload.token).catch(() => {});
        router.push('/dashboard/home');
      } else {
        Alert.alert('Login failed', res2.message || 'Invalid credentials');
      }
    } catch (e) {
      Alert.alert('Error', String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenBackground>
      <AppHeader title="Sign In" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + 32 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Brand Header Shield */}
          <View style={styles.brandHero}>
            <LinearGradient
              colors={
                theme.isDark
                  ? ['rgba(37, 99, 235, 0.35)', 'rgba(124, 58, 237, 0.25)']
                  : ['rgba(37, 99, 235, 0.16)', 'rgba(124, 58, 237, 0.10)']
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.logoBadge}
            >
              <ShieldCheck
                size={38}
                color={theme.primary}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </LinearGradient>
            <View style={styles.badgePill}>
              <Sparkles size={12} color={theme.primary} strokeWidth={2} style={{ marginRight: 5 }} />
              <Text style={[styles.badgePillText, { color: theme.primary }]}>Decentralized & Encrypted</Text>
            </View>
            <Text style={[styles.heroTitle, { color: theme.text }]}>Welcome Back</Text>
            <Text style={[styles.heroSub, { color: theme.muted }]}>
              Enter your credentials to manage your secure escrow portfolio
            </Text>
          </View>

          {/* Elevated Glassmorphic Card */}
          <GlassCard elevated style={styles.formCard}>
            {/* Identifier Input */}
            <Text style={[styles.inputLabel, { color: theme.text }]}>Email or Phone</Text>
            <View
              style={[
                styles.inputWrapper,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}
            >
              <Mail
                size={18}
                color={theme.muted}
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={styles.inputIconLeft}
              />
              <TextInput
                style={[styles.input, { color: theme.text }]}
                placeholder="name@example.com or +234..."
                placeholderTextColor={theme.placeholder}
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />
            </View>

            {/* Password Input */}
            <View style={styles.labelRow}>
              <Text style={[styles.inputLabel, { color: theme.text, marginBottom: 0 }]}>Password</Text>
              <TouchableOpacity
                onPress={() => router.push('/forgot-password')}
                activeOpacity={0.7}
              >
                <Text style={[styles.forgotLink, { color: theme.primary }]}>Forgot password?</Text>
              </TouchableOpacity>
            </View>
            <View
              style={[
                styles.inputWrapper,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  marginTop: 6,
                },
              ]}
            >
              <Lock
                size={18}
                color={theme.muted}
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={styles.inputIconLeft}
              />
              <TextInput
                style={[styles.input, { color: theme.text }]}
                placeholder="••••••••"
                placeholderTextColor={theme.placeholder}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeBtn}
                activeOpacity={0.7}
              >
                {showPassword ? (
                  <EyeOff size={19} color={theme.textSecondary} strokeWidth={1.8} />
                ) : (
                  <Eye size={19} color={theme.muted} strokeWidth={1.8} />
                )}
              </TouchableOpacity>
            </View>

            {/* Action Button */}
            <LinearGradient
              colors={theme.isDark ? palette.primaryGradientDark : palette.primaryGradientLight}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.gradientBtn}
            >
              <TouchableOpacity
                onPress={handleLogin}
                disabled={loading}
                style={styles.gradientInner}
                activeOpacity={0.85}
              >
                <Text style={styles.gradientBtnText}>
                  {loading ? 'Authenticating…' : 'Sign In'}
                </Text>
                {!loading && (
                  <ArrowRight size={18} color="#ffffff" strokeWidth={2.2} style={{ marginLeft: 6 }} />
                )}
              </TouchableOpacity>
            </LinearGradient>
          </GlassCard>

          {/* Footer Register Option */}
          <View style={styles.footerWrap}>
            <Text style={[styles.footerPrompt, { color: theme.muted }]}>
              Don't have an account?{' '}
            </Text>
            <TouchableOpacity onPress={() => router.push('/register')} activeOpacity={0.75}>
              <Text style={[styles.registerLink, { color: theme.primary }]}>
                Create one now
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  brandHero: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoBadge: {
    width: 72,
    height: 72,
    borderRadius: 24,
    borderWidth: 1.2,
    borderColor: 'rgba(59, 130, 246, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.25)',
    marginBottom: 10,
  },
  badgePillText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  heroSub: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 290,
  },
  formCard: {
    padding: 22,
    borderRadius: 24,
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.1,
    marginBottom: 6,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
  },
  forgotLink: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderRadius: 14,
    borderWidth: 1.2,
    paddingHorizontal: 14,
    marginBottom: 4,
  },
  inputIconLeft: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: 15,
  },
  eyeBtn: {
    padding: 6,
    marginLeft: 6,
  },
  gradientBtn: {
    borderRadius: 16,
    overflow: 'hidden',
    marginTop: 22,
    shadowColor: '#2563eb',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 14,
    elevation: 6,
  },
  gradientInner: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gradientBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  footerWrap: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
  },
  footerPrompt: {
    fontSize: 14,
    fontWeight: '500',
  },
  registerLink: {
    fontSize: 14,
    fontWeight: '800',
  },
});

