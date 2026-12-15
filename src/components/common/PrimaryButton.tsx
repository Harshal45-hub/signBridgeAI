import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { useApp } from '../../store/AppContext';
import { createShadow, radii, spacing, typography } from '../../theme';
import { AppIcon, IconName } from './AppIcon';

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  iconRight?: IconName;
  iconLeft?: IconName;
  variant?: 'primary' | 'secondary' | 'danger' | 'outline';
  style?: ViewStyle;
  disabled?: boolean;
}

export const PrimaryButton: React.FC<PrimaryButtonProps> = ({
  label,
  onPress,
  iconRight,
  iconLeft,
  variant = 'primary',
  style,
  disabled = false,
}) => {
  const { colors } = useApp();

  const backgroundColor =
    variant === 'primary'
      ? colors.primaryDark
      : variant === 'secondary'
      ? colors.teal
      : variant === 'danger'
      ? colors.danger
      : 'transparent';

  const textColor =
    variant === 'outline' ? colors.primaryDark : colors.textOnPrimary;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[
        styles.button,
        createShadow(colors.shadow, variant === 'outline' ? 0 : 4),
        {
          backgroundColor,
          borderWidth: variant === 'outline' ? 1.5 : 0,
          borderColor: colors.primary,
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      {iconLeft ? (
        <View style={styles.iconLeft}>
          <AppIcon name={iconLeft} size={20} color={textColor} />
        </View>
      ) : null}
      <Text style={[typography.h3, { color: textColor }]}>{label}</Text>
      {iconRight ? (
        <View style={styles.iconRight}>
          <AppIcon name={iconRight} size={20} color={textColor} />
        </View>
      ) : null}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.xxl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconLeft: {
    marginRight: spacing.sm,
  },
  iconRight: {
    marginLeft: spacing.sm,
  },
});
