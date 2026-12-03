import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  Platform,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { AuthContext } from '../../../../lib/AuthContext';
import { EscrowService } from '../../../../lib/EscrowService';
import { useTheme, palette } from '../../../../lib/theme';
import { ScreenBackground } from '../../../../lib/components/ScreenBackground';
import { AppHeader } from '../../../../lib/components/AppHeader';
import { GlassCard } from '../../../../lib/components/GlassCard';
import { LinearGradient } from 'expo-linear-gradient';
import { CreditCard, Lock } from 'lucide-react-native';

export default function PaymentSheetScreen() {
  const { dealId } = useLocalSearchParams<{ dealId: string }>();
  const { token } = React.useContext(AuthContext) as { token: string | null };
  const theme = useTheme();
  const stripeRef = useRef<unknown | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    if (!token) {
      router.replace('/login');
      return;
    }
    loadClientSecret();
  }, [token, dealId]);

  const loadClientSecret = async () => {
    try {
      const { API_BASE } = require('../../../../lib/config');
      const res = await fetch(`${API_BASE}/deals/fund.php`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify({ deal_id: Number(dealId), request_payment_sheet: true }),
      });
      const data = await res.json();
      if (!data.success || !data.data?.client_secret) {
        Alert.alert('Payment setup failed', data.message || 'Could not initialize payment.');
        router.back();
        return;
      }
      if (Platform.OS === 'web') {
        Alert.alert('Payment unavailable', 'Card funding is only available on Android and iOS.');
        router.back();
        return;
      }
      const { initPaymentSheet, presentPaymentSheet, PaymentSheet } = await import('@stripe/stripe-react-native');
      const { error } = await initPaymentSheet({
        paymentIntentClientSecret: data.data.client_secret,
      } as any);
      if (error) {
        Alert.alert('Payment setup error', error.message);
        router.back();
        return;
      }
      stripeRef.current = PaymentSheet;
      setLoading(false);
    } catch (e) {
      Alert.alert('Payment error', String(e));
      setLoading(false);
    }
  };

  const handlePay = async () => {
    if (Platform.OS === 'web') {
      Alert.alert('Payment unavailable', 'Card funding is only available on Android and iOS.');
      return;
    }
    if (!stripeRef.current) return;
    setPaying(true);
    try {
      const { presentPaymentSheet } = await import('@stripe/stripe-react-native');
      const result = await presentPaymentSheet();
      if (!result) {
        await EscrowService.fundDeal(Number(dealId));
        router.replace(`/escrow/${dealId}`);
      } else {
        Alert.alert('Payment cancelled', 'You cancelled the payment sheet.');
      }
    } catch (e) {
      Alert.alert('Payment failed', String(e));
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return (
      <ScreenBackground>
        <AppHeader title="Checkout" />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.loadingText, { color: theme.muted }]}>
            Preparing secure payment…
          </Text>
        </View>
      </ScreenBackground>
    );
  }

  return (
    <ScreenBackground>
      <AppHeader title="Checkout" />
      <View style={styles.container}>
        <GlassCard style={styles.card}>
          <CreditCard size={36} color={theme.primary} strokeWidth={1.8} style={{ marginBottom: 12 }} />
          <Text style={[styles.title, { color: theme.text }]}>Fund Escrow</Text>
          <Text style={[styles.subtitle, { color: theme.muted }]}>
            Pay securely with your card or wallet via Stripe.
          </Text>

          <LinearGradient
            colors={theme.isDark ? palette.primaryGradientDark : palette.primaryGradientLight}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.gradientButton}
          >
            <TouchableOpacity onPress={handlePay} disabled={paying} style={styles.gradientInner}>
              {paying ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <View style={styles.payBtnContent}>
                  <Lock size={16} color="#fff" strokeWidth={2} style={{ marginRight: 8 }} />
                  <Text style={styles.payText}>Pay Now</Text>
                </View>
              )}
            </TouchableOpacity>
          </LinearGradient>
        </GlassCard>
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  loadingText: { marginTop: 14, fontSize: 15 },
  card: {
    padding: 26,
    borderRadius: 20,
    alignItems: 'center',
  },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 6 },
  subtitle: { fontSize: 14, textAlign: 'center', marginBottom: 24, lineHeight: 20 },
  gradientButton: {
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
  },
  gradientInner: {
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  payText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
