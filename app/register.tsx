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
  UserPlus,
  User,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react-native';
import { AuthContext } from '../lib/AuthContext';
import { API_BASE } from '../lib/config';
import { useTheme, palette } from '../lib/theme';
import { ScreenBackground } from '../lib/components/ScreenBackground';
import { AppHeader } from '../lib/components/AppHeader';
import { GlassCard } from '../lib/components/GlassCard';

export default function RegisterScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const { setToken, setUser } = useContext(AuthContext);

  const handleRegister = async () => {
    if (!fullName.trim() || !email.trim() || !phone.trim() || !password) {
      Alert.alert('Missing fields', 'Please fill in all required fields.');
      return;
    }
    if (password !== confirm) {
      Alert.alert('Password mismatch', 'The passwords entered do not match.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Password too short', 'Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/register.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
        }),
      });
      const res2 = await res.json();
      // The API wraps payloads in a `data` envelope: { success, message, data: { user, token } }
      const payload = res2.data ?? {};
      if (res2.success && payload.token) {
        await setToken(payload.token);
        setUser(payload.user ?? null);
        router.push('/dashboard/home');
      } else {
        Alert.alert('Registration failed', res2.message || 'Try again');
      }
    } catch (e) {
      Alert.alert('Error', String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenBackground>
      <AppHeader title="Create Account" />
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
          {/* Header Brand Badge */}
          <View style={styles.brandHero}>
            <LinearGradient
              colors={
                theme.isDark
                  ? ['rgba(16, 185, 129, 0.30)', 'rgba(37, 99, 235, 0.20)']
                  : ['rgba(5, 150, 105, 0.14)', 'rgba(37, 99, 235, 0.10)']
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.logoBadge}
            >
              <UserPlus
                size={34}
                color={theme.isDark ? '#34d399' : '#059669'}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </LinearGradient>
            <Text style={[styles.heroTitle, { color: theme.text }]}>Join SecurePay</Text>
            <Text style={[styles.heroSub, { color: theme.muted }]}>
              Create your account to start executing protected escrow contracts
            </Text>
          </View>

          {/* Elevated Glassmorphic Form Card */}
          <GlassCard elevated style={styles.formCard}>
            {/* Full Name */}
            <Text style={[styles.inputLabel, { color: theme.text }]}>Full Name</Text>
            <View
              style={[
                styles.inputWrapper,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <User
                size={18}
                color={theme.muted}
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={styles.inputIconLeft}
              />
              <TextInput
                style={[styles.input, { color: theme.text }]}
                placeholder="e.g. Samuel Adebayo"
                placeholderTextColor={theme.placeholder}
                value={fullName}
                onChangeText={setFullName}
              />
            </View>

            {/* Email Address */}
            <Text style={[styles.inputLabel, { color: theme.text, marginTop: 14 }]}>Email Address</Text>
            <View
              style={[
                styles.inputWrapper,
                { backgroundColor: theme.surface, borderColor: theme.border },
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
                placeholder="name@example.com"
                placeholderTextColor={theme.placeholder}
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />
            </View>

            {/* Phone Number */}
            <Text style={[styles.inputLabel, { color: theme.text, marginTop: 14 }]}>Phone Number</Text>
            <View
              style={[
                styles.inputWrapper,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Phone
                size={18}
                color={theme.muted}
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={styles.inputIconLeft}
              />
              <TextInput
                style={[styles.input, { color: theme.text }]}
                placeholder="+234 800 000 0000"
                placeholderTextColor={theme.placeholder}
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
              />
            </View>

            {/* Password */}
            <Text style={[styles.inputLabel, { color: theme.text, marginTop: 14 }]}>Password</Text>
            <View
              style={[
                styles.inputWrapper,
                { backgroundColor: theme.surface, borderColor: theme.border },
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
                placeholder="Min. 6 characters"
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

            {/* Confirm Password */}
            <Text style={[styles.inputLabel, { color: theme.text, marginTop: 14 }]}>Confirm Password</Text>
            <View
              style={[
                styles.inputWrapper,
                { backgroundColor: theme.surface, borderColor: theme.border },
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
                placeholder="Re-enter password"
                placeholderTextColor={theme.placeholder}
                secureTextEntry={!showConfirm}
                value={confirm}
                onChangeText={setConfirm}
              />
              <TouchableOpacity
                onPress={() => setShowConfirm(!showConfirm)}
                style={styles.eyeBtn}
                activeOpacity={0.7}
              >
                {showConfirm ? (
                  <EyeOff size={19} color={theme.textSecondary} strokeWidth={1.8} />
                ) : (
                  <Eye size={19} color={theme.muted} strokeWidth={1.8} />
                )}
              </TouchableOpacity>
            </View>

            {/* Submit Gradient Button */}
            <LinearGradient
              colors={theme.isDark ? palette.primaryGradientDark : palette.primaryGradientLight}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.gradientBtn}
            >
              <TouchableOpacity
                onPress={handleRegister}
                disabled={loading}
                style={styles.gradientInner}
                activeOpacity={0.85}
              >
                <Text style={styles.gradientBtnText}>
                  {loading ? 'Registering…' : 'Create Account'}
                </Text>
                {!loading && (
                  <ArrowRight size={18} color="#ffffff" strokeWidth={2.2} style={{ marginLeft: 6 }} />
                )}
              </TouchableOpacity>
            </LinearGradient>
          </GlassCard>

          {/* Footer Back to Login */}
          <View style={styles.footerWrap}>
            <Text style={[styles.footerPrompt, { color: theme.muted }]}>
              Already have an account?{' '}
            </Text>
            <TouchableOpacity onPress={() => router.push('/login')} activeOpacity={0.75}>
              <Text style={[styles.registerLink, { color: theme.primary }]}>
                Sign In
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
    paddingTop: 8,
  },
  brandHero: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logoBadge: {
    width: 68,
    height: 68,
    borderRadius: 22,
    borderWidth: 1.2,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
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
    maxWidth: 300,
  },
  formCard: {
    padding: 22,
    borderRadius: 24,
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.1,
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderRadius: 14,
    borderWidth: 1.2,
    paddingHorizontal: 14,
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

