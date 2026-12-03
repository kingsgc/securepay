import React, { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { useContext } from 'react';
import { AuthContext } from './AuthContext';
import { DASHBOARD_PATH } from './config';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
} from 'react-native';
import LottieView from 'lottie-react-native';
import { RelativePathString } from 'expo-router';
import { useTheme, palette } from './theme';
import { ScreenBackground } from './components/ScreenBackground';
import { GlassCard } from './components/GlassCard';
import { LinearGradient } from 'expo-linear-gradient';
const _welcomeRoute: Parameters<typeof router.replace>[0] = DASHBOARD_PATH as unknown as Parameters<typeof router.replace>[0];

const { width } = Dimensions.get('window');

export default function WelcomeScreen() {
  const theme = useTheme();
  const { token } = useContext(AuthContext);
  const [rx, setRx] = useState(0);
  const [opacity, setOpacity] = useState(0);

  useEffect(() => {
    const t1 = setTimeout(() => setRx(1), 100);
    const t2 = setTimeout(() => setOpacity(1), 400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  if (token) {
    router.replace(_welcomeRoute);
    return null;
  }

  return (
    <ScreenBackground>
      <View style={styles.top}>
        <View style={styles.animWrap}>
          <LottieView
            source={{ uri: 'https://assets7.lottiefiles.com/packages/lf20_jcikwtux.json' }}
            autoPlay
            loop
            style={styles.anim}
          />
        </View>
        <View style={styles.logoRow}>
          <View style={[styles.dot, { backgroundColor: theme.primary }]} />
          <View style={[styles.dot, { backgroundColor: '#3b82f6' }]} />
          <View style={[styles.dot, { backgroundColor: '#60a5fa' }]} />
        </View>
        <Text style={[styles.tagline, { color: theme.muted }]}>
          Escrow that feels safe
        </Text>
      </View>

      <GlassCard style={styles.card}>
        <Text
          style={[
            styles.title,
            {
              color: theme.text,
              transform: [{ scale: rx }],
              opacity,
            },
          ]}
        >
          SecurePay
        </Text>
        <Text style={[styles.sub, { color: theme.muted }]}>
          Send money on escrow with a beautiful, calm experience.
        </Text>

        <LinearGradient
          colors={theme.isDark ? palette.primaryGradientDark : palette.primaryGradientLight}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.primaryBtn}
        >
          <TouchableOpacity
            onPress={() => router.push('/login' as unknown as Parameters<typeof router.push>[0])}
            style={styles.btnInner}
          >
            <Text style={styles.primaryText}>Get Started</Text>
          </TouchableOpacity>
        </LinearGradient>

        <TouchableOpacity
          style={styles.secondary}
          onPress={() => router.push('/register' as unknown as Parameters<typeof router.push>[0])}
        >
          <Text style={[styles.secondaryText, { color: theme.primary }]}>
            Create Account
          </Text>
        </TouchableOpacity>
      </GlassCard>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  top: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 40,
  },
  animWrap: {
    width: 220,
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
  },
  anim: {
    width: 220,
    height: 220,
  },
  logoRow: {
    flexDirection: 'row',
    marginTop: 8,
    gap: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  tagline: {
    marginTop: 16,
    fontSize: 14,
    fontWeight: '500',
    letterSpacing: 0.5,
  },
  card: {
    borderRadius: 20,
    padding: 24,
    width: width - 48,
    marginBottom: 24,
  },
  title: {
    fontSize: 30,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },
  sub: {
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  primaryBtn: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  btnInner: {
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  secondary: {
    marginTop: 14,
    paddingVertical: 8,
    alignItems: 'center',
  },
  secondaryText: {
    fontSize: 15,
    fontWeight: '500',
  },
});

