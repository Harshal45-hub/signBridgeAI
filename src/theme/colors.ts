export interface ColorPalette {
  background: string;
  backgroundSecondary: string;
  surface: string;
  surfaceTint: string;
  surfaceDarkGlass: string;
  primary: string;
  primaryDark: string;
  primaryLight: string;
  gradientPrimaryStart: string;
  gradientPrimaryEnd: string;
  gradientTealStart: string;
  gradientTealEnd: string;
  teal: string;
  tealSoft: string;
  emerald: string;
  emeraldSoft: string;
  amber: string;
  amberSoft: string;
  danger: string;
  dangerSoft: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textOnPrimary: string;
  border: string;
  shadow: string;
  callBackground: string;
}

export const standardColors: ColorPalette = {
  background: '#F3EEFF',
  backgroundSecondary: '#EAE2FF',
  surface: '#FFFFFF',
  surfaceTint: '#EFEAFF',
  surfaceDarkGlass: 'rgba(24, 18, 48, 0.78)',
  primary: '#5B3CE6',
  primaryDark: '#311B6B',
  primaryLight: '#8B6EFF',
  gradientPrimaryStart: '#5E42E8',
  gradientPrimaryEnd: '#352075',
  gradientTealStart: '#96ECD8',
  gradientTealEnd: '#5CC9B8',
  teal: '#14B8A6',
  tealSoft: '#D1FAE5',
  emerald: '#16A34A',
  emeraldSoft: '#DCFCE7',
  amber: '#F59E0B',
  amberSoft: '#FEF3C7',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  textPrimary: '#1D1538',
  textSecondary: '#4E446E',
  textMuted: '#7C7399',
  textOnPrimary: '#FFFFFF',
  border: '#E2D9FA',
  shadow: '#2D1B69',
  callBackground: '#120E24',
};

export const highContrastColors: ColorPalette = {
  ...standardColors,
  background: '#FFFFFF',
  backgroundSecondary: '#F0F0F5',
  surface: '#FFFFFF',
  surfaceTint: '#E8E3FF',
  surfaceDarkGlass: 'rgba(10, 8, 20, 0.92)',
  primary: '#2A0FB8',
  primaryDark: '#160668',
  primaryLight: '#4C2CE0',
  gradientPrimaryStart: '#2A0FB8',
  gradientPrimaryEnd: '#120554',
  gradientTealStart: '#0D7A6C',
  gradientTealEnd: '#064F45',
  teal: '#0B6E61',
  tealSoft: '#B7F4E8',
  emerald: '#0F7A33',
  emeraldSoft: '#B8F5CC',
  textPrimary: '#000000',
  textSecondary: '#1A1A1A',
  textMuted: '#333333',
  border: '#4A3B8C',
  callBackground: '#05040A',
};
