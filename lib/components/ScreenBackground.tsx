import React from 'react';
import { StyleSheet, View, ViewProps, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme, palette } from '../theme';

interface ScreenBackgroundProps extends ViewProps {
  children: React.ReactNode;
  ambientLightGlow?: boolean;
}

const { width, height } = Dimensions.get('window');

export const ScreenBackground: React.FC<ScreenBackgroundProps> = ({
  children,
  ambientLightGlow = true,
  style,
  ...props
}) => {
  const theme = useTheme();
  const colors = theme.isDark ? palette.ambientDark : palette.ambientLight;

  return (
    <View style={[styles.container, { backgroundColor: theme.background }, style]} {...props}>
      {/* Dynamic Multi-Color Ambient Mesh Gradient Background (Windows 11 inspired) */}
      <LinearGradient
        colors={[colors[0], colors[1], colors[2], colors[3], colors[4]]}
        locations={[0, 0.25, 0.55, 0.8, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFillObject}
      />

      {/* Ambient Lighting Orbs / Atmospheric Depth */}
      {ambientLightGlow && (
        <>
          <View
            pointerEvents="none"
            style={[
              styles.glowOrb,
              {
                top: -80,
                right: -60,
                width: width * 0.75,
                height: width * 0.75,
                backgroundColor: theme.ambientGlow1,
                opacity: theme.isDark ? 0.15 : 0.22,
              },
            ]}
          />
          <View
            pointerEvents="none"
            style={[
              styles.glowOrb,
              {
                top: height * 0.35,
                left: -80,
                width: width * 0.8,
                height: width * 0.8,
                backgroundColor: theme.ambientGlow2,
                opacity: theme.isDark ? 0.12 : 0.18,
              },
            ]}
          />
          <View
            pointerEvents="none"
            style={[
              styles.glowOrb,
              {
                bottom: -60,
                right: -40,
                width: width * 0.7,
                height: width * 0.7,
                backgroundColor: theme.ambientGlow3,
                opacity: theme.isDark ? 0.14 : 0.20,
              },
            ]}
          />
        </>
      )}

      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
  glowOrb: {
    position: 'absolute',
    borderRadius: 999,
  },
});
