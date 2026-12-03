import React, { useRef, useEffect, useState, useContext } from 'react';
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
import { EscrowService, type Deal as DealType } from '../../../../lib/EscrowService';
import { AuthContext } from '../../../../lib/AuthContext';
import { useTheme, palette } from '../../../../lib/theme';
import { ScreenBackground } from '../../../../lib/components/ScreenBackground';
import { AppHeader } from '../../../../lib/components/AppHeader';
import { GlassCard } from '../../../../lib/components/GlassCard';
import { LinearGradient } from 'expo-linear-gradient';
import { ShieldCheck, ArrowRight } from 'lucide-react-native';

type LocalParams = { dealId: string };

export default function PayDealScreen() {
  const { dealId } = useLocalSearchParams<LocalParams>();
  const { token } = React.useContext(AuthContext) as { token: string | null };
  const theme = useTheme();
  const stripeRef = useRef<unknown | null>(null);
  const [deal, setDeal] = useState<DealType | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [clientSecret, setClientSecret] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      router.replace('/login');
      return;
    }
    loadDealAndSecret();
  }, [token, dealId]);

  const loadDealAndSecret = async () => {
    try {
      if (dealId) {
        EscrowService.getDeal(Number(dealId), true).then(setDeal).catch(() => {});
      }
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
      setClientSecret(data.data.client_secret);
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
        <AppHeader title="Fund Escrow" />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.loadingText, { color: theme.muted }]}>
            Preparing secure payment…
          </Text>
        </View>
      </ScreenBackground>
    );
  }

  const naira = (n?: number) =>
    n != null ? '₦' + n.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—';

  return (
    <ScreenBackground>
      <AppHeader title="Fund Escrow" />
      <View style={styles.container}>
        {deal && (
          <GlassCard style={styles.summaryCard}>
            <View style={styles.summaryHeader}>
              <ShieldCheck size={28} color={theme.primary} strokeWidth={1.8} />
              <View style={{ marginLeft: 12, flex: 1 }}>
                <Text style={[styles.dealCode, { color: theme.muted }]}>{deal.deal_code}</Text>
                <Text style={[styles.dealTitle, { color: theme.text }]} numberOfLines={1}>{deal.title}</Text>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: theme.isDark ? '#334155' : '#e2e8f0' }]} />

            <View style={styles.row}>
              <Text style={[styles.label, { color: theme.muted }]}>Seller</Text>
              <Text style={[styles.val, { color: theme.text }]}>{deal.seller?.full_name || '—'}</Text>
            </View>

            <View style={styles.row}>
              <Text style={[styles.label, { color: theme.muted }]}>Deal Amount</Text>
              <Text style={[styles.val, { color: theme.text }]}>{naira(deal.amount)}</Text>
            </View>

            {deal.fee_summary && (
              <View style={styles.row}>
                <Text style={[styles.label, { color: theme.muted }]}>Fee Option</Text>
                <Text style={[styles.val, { color: theme.text }]}>
                  {deal.fee_summary.option.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                </Text>
              </View>
            )}

            <View style={[styles.divider, { backgroundColor: theme.isDark ? '#334155' : '#e2e8f0' }]} />

            <View style={styles.row}>
              <Text style={[styles.totalLabel, { color: theme.text }]}>Total to Pay</Text>
              <Text style={[styles.totalVal, { color: theme.primary }]}>
                {naira(deal.fee_summary?.total_paid_by_buyer ?? deal.total_amount)}
              </Text>
            </View>
          </GlassCard>
        )}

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
              <View style={styles.btnRow}>
                <Text style={styles.gradientButtonText}>Pay Now</Text>
                <ArrowRight size={18} color="#fff" strokeWidth={2} style={{ marginLeft: 8 }} />
              </View>
            )}
          </TouchableOpacity>
        </LinearGradient>
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  loadingText: { marginTop: 14, fontSize: 15 },
  summaryCard: {
    padding: 20,
    borderRadius: 20,
    marginBottom: 24,
  },
  summaryHeader: { flexDirection: 'row', alignItems: 'center' },
  dealCode: { fontSize: 12, fontWeight: '600', letterSpacing: 0.5 },
  dealTitle: { fontSize: 17, fontWeight: '700', marginTop: 2 },
  divider: { height: 1, marginVertical: 14 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  label: { fontSize: 14 },
  val: { fontSize: 14, fontWeight: '600' },
  totalLabel: { fontSize: 16, fontWeight: '700' },
  totalVal: { fontSize: 18, fontWeight: '800' },
  gradientButton: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  gradientInner: {
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gradientButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});
