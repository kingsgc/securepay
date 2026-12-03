import { useColorScheme } from 'react-native';

export const palette = {
  // Ambient Mesh Gradient Colors (Windows 11 dynamic wallpaper vibe)
  ambientDark: ['#080D1A', '#0B1528', '#111A3E', '#16123D', '#0B1B2B'] as const,
  ambientLight: ['#F1F5FD', '#E2ECFC', '#E8EFFB', '#F8FAFC', '#DFE9F7'] as const,

  // Accent Gradients
  primaryGradient: ['#2563EB', '#4F46E5', '#7C3AED'] as const,
  primaryGradientDark: ['#2563EB', '#4F46E5', '#7C3AED'] as const,
  primaryGradientLight: ['#2563EB', '#3B82F6', '#60A5FA'] as const,
  successGradient: ['#059669', '#10B981', '#34D399'] as const,
  successGradientDark: ['#059669', '#10B981', '#34D399'] as const,
  successGradientLight: ['#059669', '#10B981', '#34D399'] as const,
  dangerGradient: ['#DC2626', '#EF4444', '#F87171'] as const,
  dangerGradientDark: ['#DC2626', '#EF4444', '#F87171'] as const,
  dangerGradientLight: ['#DC2626', '#EF4444', '#F87171'] as const,
  emeraldGlow: ['#047857', '#059669', '#10B981'] as const,
  cyberBlue: ['#0284C7', '#0EA5E9', '#38BDF8'] as const,

  // Glassmorphic Surface Tints
  glassDark: 'rgba(15, 23, 42, 0.72)',
  glassDarkElevated: 'rgba(30, 41, 59, 0.82)',
  glassDarkInput: 'rgba(15, 23, 42, 0.65)',
  glassBorderDark: 'rgba(255, 255, 255, 0.12)',
  glassBorderDarkStrong: 'rgba(255, 255, 255, 0.22)',
  glassHighlightDark: 'rgba(255, 255, 255, 0.06)',

  glassLight: 'rgba(255, 255, 255, 0.78)',
  glassLightElevated: 'rgba(255, 255, 255, 0.92)',
  glassLightInput: 'rgba(241, 245, 249, 0.85)',
  glassBorderLight: 'rgba(255, 255, 255, 0.75)',
  glassBorderLightStrong: 'rgba(203, 213, 225, 0.85)',
  glassHighlightLight: 'rgba(255, 255, 255, 0.50)',
};

const light = {
  isDark: false,
  primary: '#2563eb',
  primaryMuted: '#dbeafe',
  success: '#059669',
  successMuted: '#d1fae5',
  danger: '#dc3545',
  dangerMuted: '#fee2e2',
  warning: '#d97706',
  warningMuted: '#fef3c7',
  info: '#0284c7',
  infoMuted: '#e0f2fe',
  
  background: '#F1F5F9',
  surface: palette.glassLight,
  surfaceElevated: palette.glassLightElevated,
  inputBg: palette.glassLightInput,
  border: palette.glassBorderLightStrong,
  borderSubtle: 'rgba(203, 213, 225, 0.6)',
  
  text: '#0F172A',
  textSecondary: '#475569',
  muted: '#64748B',
  placeholder: '#94A3B8',
  white: '#FFFFFF',
  
  ambientGlow1: '#60A5FA',
  ambientGlow2: '#A78BFA',
  ambientGlow3: '#38BDF8',
};

const dark = {
  isDark: true,
  primary: '#3B82F6',
  primaryMuted: 'rgba(59, 130, 246, 0.16)',
  success: '#10B981',
  successMuted: 'rgba(16, 185, 129, 0.16)',
  danger: '#EF4444',
  dangerMuted: 'rgba(239, 68, 68, 0.16)',
  warning: '#F59E0B',
  warningMuted: 'rgba(245, 158, 11, 0.16)',
  info: '#38BDF8',
  infoMuted: 'rgba(56, 189, 248, 0.16)',
  
  background: '#0B1120',
  surface: palette.glassDark,
  surfaceElevated: palette.glassDarkElevated,
  inputBg: palette.glassDarkInput,
  border: palette.glassBorderDark,
  borderSubtle: 'rgba(255, 255, 255, 0.08)',
  
  text: '#F8FAFC',
  textSecondary: '#CBD5E1',
  muted: '#94A3B8',
  placeholder: '#64748B',
  white: '#FFFFFF',

  ambientGlow1: '#3B82F6',
  ambientGlow2: '#8B5CF6',
  ambientGlow3: '#06B6D4',
};

export type Theme = typeof dark;

export const useTheme = (): Theme => {
  const colorScheme = useColorScheme();
  return colorScheme === 'light' ? light : dark;
};
