import React from 'react';
import {
  StyleSheet,
  View,
  ViewProps,
  TouchableOpacity,
  TouchableOpacityProps,
  Platform,
} from 'react-native';
import { useTheme, palette } from '../theme';

interface GlassCardProps extends ViewProps {
  children: React.ReactNode;
  elevated?: boolean;
  onPress?: TouchableOpacityProps['onPress'];
  activeOpacity?: number;
  highlight?: boolean;
  bordered?: boolean;
  disabled?: boolean;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  elevated = false,
  onPress,
  activeOpacity = 0.78,
  highlight = false,
  bordered = true,
  disabled = false,
  style,
  ...props
}) => {
  const theme = useTheme();

  const cardStyle = [
    styles.card,
    {
      backgroundColor: elevated ? theme.surfaceElevated : theme.surface,
      borderColor: bordered
        ? highlight
          ? theme.primary
          : theme.border
        : 'transparent',
    },
    elevated ? styles.elevatedShadow : styles.standardShadow,
    style,
  ];

  if (onPress) {
    const { onBlur, onFocus, ...restProps } = props as any;
    return (
      <TouchableOpacity
        activeOpacity={activeOpacity}
        onPress={onPress}
        disabled={disabled}
        style={cardStyle}
        {...restProps}
      >
        {children}
      </TouchableOpacity>
    );
  }

  return (
    <View style={cardStyle} {...props}>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  standardShadow: {
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.12,
        shadowRadius: 12,
      },
      android: {
        elevation: 3,
      },
      default: {},
    }),
  },
  elevatedShadow: {
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.20,
        shadowRadius: 18,
      },
      android: {
        elevation: 6,
      },
      default: {},
    }),
  },
});
