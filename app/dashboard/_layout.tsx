import React from 'react';
import { Tabs } from "expo-router";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BlurView } from 'expo-blur';
import Animated, {
  useAnimatedStyle,
  withSpring,
  interpolateColor,
  useDerivedValue,
} from 'react-native-reanimated';
import { Home, ShieldCheck, User } from 'lucide-react-native';
import { useTheme } from "../../lib/theme";
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';

interface TabItemProps {
  name: string;
  isFocused: boolean;
  onPress: () => void;
  onLongPress: () => void;
  theme: ReturnType<typeof useTheme>;
}

function TabItem({ name, isFocused, onPress, onLongPress, theme }: TabItemProps) {
  // Smooth spring animation for icon scale & position
  const progress = useDerivedValue(() => {
    return withSpring(isFocused ? 1 : 0, {
      damping: 15,
      stiffness: 180,
      mass: 0.6,
    });
  }, [isFocused]);

  const animatedIconStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { scale: 1 + progress.value * 0.12 },
        { translateY: -progress.value * 2 },
      ],
    };
  });

  const animatedPillStyle = useAnimatedStyle(() => {
    return {
      opacity: progress.value,
      transform: [{ scale: 0.85 + progress.value * 0.15 }],
    };
  });

  const animatedTextStyle = useAnimatedStyle(() => {
    return {
      color: interpolateColor(
        progress.value,
        [0, 1],
        [theme.muted, theme.primary]
      ),
      transform: [{ scale: 0.95 + progress.value * 0.05 }],
      fontWeight: isFocused ? '700' : '500',
    };
  });

  const renderIcon = () => {
    const iconColor = isFocused ? theme.primary : theme.muted;
    const props = {
      size: 22,
      color: iconColor,
      strokeWidth: isFocused ? 2.2 : 1.8,
      strokeLinecap: "round" as const,
      strokeLinejoin: "round" as const,
    };

    switch (name) {
      case 'home':
        return <Home {...props} />;
      case 'escrow':
        return <ShieldCheck {...props} />;
      case 'profile':
        return <User {...props} />;
      default:
        return <Home {...props} />;
    }
  };

  const getLabel = () => {
    switch (name) {
      case 'home':
        return 'Home';
      case 'escrow':
        return 'Escrow';
      case 'profile':
        return 'Profile';
      default:
        return name;
    }
  };

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={isFocused ? { selected: true } : {}}
      onPress={onPress}
      onLongPress={onLongPress}
      style={styles.tabButton}
      activeOpacity={0.8}
    >
      {/* Active Glowing Background Pill */}
      <Animated.View
        style={[
          styles.activePill,
          {
            backgroundColor: theme.isDark
              ? 'rgba(59, 130, 246, 0.16)'
              : 'rgba(37, 99, 235, 0.10)',
            borderColor: theme.isDark
              ? 'rgba(59, 130, 246, 0.28)'
              : 'rgba(37, 99, 235, 0.18)',
          },
          animatedPillStyle,
        ]}
      />

      <Animated.View style={animatedIconStyle}>
        {renderIcon()}
      </Animated.View>

      <Animated.Text style={[styles.tabLabel, animatedTextStyle]}>
        {getLabel()}
      </Animated.Text>
    </TouchableOpacity>
  );
}

function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();

  // Primary visible tabs
  const visibleTabRoutes = state.routes.filter(
    (route) => ['home', 'escrow', 'profile'].includes(route.name)
  );

  // Floating bottom positioning: respect home indicator / safe area
  const bottomPosition = Math.max(insets.bottom + 6, Platform.OS === 'ios' ? 16 : 14);

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.floatingContainer,
        { bottom: bottomPosition },
      ]}
    >
      <View
        style={[
          styles.tabBarCard,
          {
            backgroundColor: theme.isDark
              ? 'rgba(15, 23, 42, 0.88)'
              : 'rgba(255, 255, 255, 0.92)',
            borderColor: theme.isDark
              ? 'rgba(255, 255, 255, 0.15)'
              : 'rgba(255, 255, 255, 0.80)',
            shadowColor: theme.isDark ? '#000000' : '#1e293b',
          },
        ]}
      >
        {Platform.OS === 'ios' && (
          <BlurView
            intensity={40}
            tint={theme.isDark ? 'dark' : 'light'}
            style={StyleSheet.absoluteFill}
          />
        )}

        <View style={styles.tabItemsRow}>
          {visibleTabRoutes.map((route) => {
            const index = state.routes.indexOf(route);
            const isFocused = state.index === index;

            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });

              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name, route.params);
              }
            };

            const onLongPress = () => {
              navigation.emit({
                type: 'tabLongPress',
                target: route.key,
              });
            };

            return (
              <TabItem
                key={route.key}
                name={route.name}
                isFocused={isFocused}
                onPress={onPress}
                onLongPress={onLongPress}
                theme={theme}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

export default function DashboardLayout() {
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen name="home" options={{ title: "Home" }} />
      <Tabs.Screen name="escrow" options={{ title: "Escrow" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />

      {/* Non-tab screens in the dashboard group */}
      <Tabs.Screen name="history" options={{ href: null }} />
      <Tabs.Screen name="notifications" options={{ href: null }} />
      <Tabs.Screen name="kyc" options={{ href: null }} />
      <Tabs.Screen name="withdraw" options={{ href: null }} />
      <Tabs.Screen name="fund" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  floatingContainer: {
    position: 'absolute',
    left: 20,
    right: 20,
    alignItems: 'center',
    zIndex: 999,
  },
  tabBarCard: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 28,
    borderWidth: 1.2,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 12,
  },
  tabItemsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 7,
    paddingHorizontal: 8,
    height: 64,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    position: 'relative',
    borderRadius: 20,
  },
  activePill: {
    position: 'absolute',
    top: 3,
    bottom: 3,
    left: 8,
    right: 8,
    borderRadius: 18,
    borderWidth: 1,
  },
  tabLabel: {
    fontSize: 11,
    marginTop: 3,
    letterSpacing: -0.1,
  },
});

