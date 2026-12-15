import { ViewStyle } from 'react-native';

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

export const radii = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
};

export const createShadow = (shadowColor: string, elevation = 4): ViewStyle => ({
  shadowColor,
  shadowOffset: { width: 0, height: Math.max(2, Math.floor(elevation / 2)) },
  shadowOpacity: 0.12,
  shadowRadius: elevation * 2,
  elevation,
});
