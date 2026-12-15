import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppIcon } from '../../components/common/AppIcon';
import { SignBridgeLogo } from '../../components/common/SignBridgeLogo';
import { useApp } from '../../store/AppContext';
import { createShadow, spacing, typography } from '../../theme';
import { RootStackParamList } from '../../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Splash'>;

export const SplashScreen: React.FC<Props> = ({ navigation }) => {
  const { colors, settings, isHydrated } = useApp();
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();
  }, [fadeAnim]);

  useEffect(() => {
    if (!isHydrated) {
      return;
    }
    const timer = setTimeout(() => {
      navigation.replace(settings.hasCompletedOnboarding ? 'MainTabs' : 'Onboarding');
    }, 1400);
    return () => clearTimeout(timer);
  }, [isHydrated, navigation, settings.hasCompletedOnboarding]);

  const handleContinue = () => {
    navigation.replace(settings.hasCompletedOnboarding ? 'MainTabs' : 'Onboarding');
  };

  return (
    <LinearGradient
      colors={['#FFFFFF', '#EFEAFF', '#5E42E8', '#311B6B']}
      locations={[0, 0.48, 0.78, 1]}
      style={styles.container}
    >
      <Animated.View style={[styles.centerContent, { opacity: fadeAnim }]}>
        <View style={styles.logoWrap}>
          <SignBridgeLogo size={120} />
        </View>
        <Text style={[typography.heroTitle, styles.title, { color: colors.textPrimary }]}>
          SignBridge <Text style={{ color: colors.primary }}>AI</Text>
        </Text>
        <Text style={[typography.bodyMedium, styles.tagline, { color: colors.textSecondary }]}>
          No Barriers.{'\n'}Just Connection.
        </Text>
      </Animated.View>

      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Continue"
        onPress={handleContinue}
        style={[
          styles.nextCircle,
          createShadow(colors.primaryDark, 6),
          { backgroundColor: 'rgba(255, 255, 255, 0.88)' },
        ]}
      >
        <AppIcon name="arrowRight" size={24} color={colors.primaryDark} />
      </TouchableOpacity>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 72,
    paddingHorizontal: spacing.xxl,
  },
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrap: {
    marginBottom: spacing.xl,
  },
  title: {
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  tagline: {
    textAlign: 'center',
    fontSize: 18,
    lineHeight: 26,
  },
  nextCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
