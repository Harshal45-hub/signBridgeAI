import { TextStyle } from 'react-native';

export const fontFamily = {
  regular: 'sans-serif',
  medium: 'sans-serif-medium',
  bold: 'sans-serif-bold',
};

export const typography: Record<string, TextStyle> = {
  heroTitle: {
    fontFamily: fontFamily.bold,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  h1: {
    fontFamily: fontFamily.bold,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  h2: {
    fontFamily: fontFamily.bold,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700',
  },
  h3: {
    fontFamily: fontFamily.medium,
    fontSize: 17,
    lineHeight: 23,
    fontWeight: '600',
  },
  body: {
    fontFamily: fontFamily.regular,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400',
  },
  bodyMedium: {
    fontFamily: fontFamily.medium,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
  },
  caption: {
    fontFamily: fontFamily.regular,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400',
  },
  label: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
};
