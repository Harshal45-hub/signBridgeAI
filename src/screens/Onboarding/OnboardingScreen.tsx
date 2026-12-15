import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppIcon, IconName } from '../../components/common/AppIcon';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { useApp } from '../../store/AppContext';
import { createShadow, radii, spacing, typography } from '../../theme';
import { RootStackParamList } from '../../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Onboarding'>;

interface Slide {
  title: string;
  description: string;
  icon: IconName;
  badgeIcon: IconName;
  accent: string;
}

const SLIDES: Slide[] = [
  {
    title: 'Breaking the\nCommunication Barrier',
    description:
      'Connect with anyone, anytime — with on-device AI landmarks and accessible video calling.',
    icon: 'hand',
    badgeIcon: 'spark',
    accent: '#5B3CE6',
  },
  {
    title: 'Indian Sign Language\nto Spoken Voice',
    description:
      'Supported ISL signs are recognized, turned into readable text, and spoken aloud to the hearing participant.',
    icon: 'volume',
    badgeIcon: 'hand',
    accent: '#14B8A6',
  },
  {
    title: 'Spoken Words to\nLive Text Captions',
    description:
      'The hearing participant’s voice is transcribed into clear, high-contrast captions for Deaf users.',
    icon: 'captions',
    badgeIcon: 'mic',
    accent: '#3B82F6',
  },
  {
    title: 'Private, Accessible\nVideo Calling',
    description:
      'Peer-to-peer WebRTC calls with no default call recording and full control over camera, mic, and captions.',
    icon: 'video',
    badgeIcon: 'shield',
    accent: '#311B6B',
  },
];

export const OnboardingScreen: React.FC<Props> = ({ navigation }) => {
  const { colors, updateSettings } = useApp();
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const isLast = index === SLIDES.length - 1;

  const finishOnboarding = async () => {
    await updateSettings({ hasCompletedOnboarding: true });
    navigation.replace('MainTabs');
  };

  const handleNext = () => {
    if (isLast) {
      finishOnboarding();
    } else {
      setIndex(prev => prev + 1);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.topRow}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Skip onboarding"
          onPress={finishOnboarding}
          style={styles.skipBtn}
        >
          <Text style={[typography.bodyMedium, { color: colors.primary }]}>Skip</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <Text style={[typography.h1, styles.title, { color: colors.textPrimary }]}>
          {slide.title}
        </Text>
        <Text style={[typography.body, styles.description, { color: colors.textSecondary }]}>
          {slide.description}
        </Text>

        <View
          style={[
            styles.illustrationCard,
            createShadow(colors.shadow, 6),
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={[styles.mainCircle, { backgroundColor: colors.surfaceTint }]}>
            <AppIcon name={slide.icon} size={64} color={slide.accent} />
          </View>
          <View
            style={[
              styles.floatingBadge,
              createShadow(colors.shadow, 4),
              { backgroundColor: slide.accent },
            ]}
          >
            <AppIcon name={slide.badgeIcon} size={22} color="#FFFFFF" />
          </View>
        </View>
      </View>

      <View style={styles.footer}>
        <View style={styles.dotsRow}>
          {SLIDES.map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                {
                  backgroundColor: i === index ? colors.primaryDark : colors.border,
                  width: i === index ? 24 : 8,
                },
              ]}
            />
          ))}
        </View>

        <PrimaryButton
          label={isLast ? 'Get Started' : 'Next'}
          iconRight="arrowRight"
          onPress={handleNext}
          style={styles.cta}
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: spacing.xxl,
    paddingBottom: spacing.xxl,
  },
  topRow: {
    alignItems: 'flex-end',
    paddingTop: spacing.sm,
  },
  skipBtn: {
    minHeight: 44,
    minWidth: 48,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    textAlign: 'center',
    fontSize: 26,
    lineHeight: 33,
    marginBottom: spacing.md,
  },
  description: {
    textAlign: 'center',
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.xxxl,
  },
  illustrationCard: {
    width: 220,
    height: 220,
    borderRadius: radii.xl,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  mainCircle: {
    width: 132,
    height: 132,
    borderRadius: 66,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingBadge: {
    position: 'absolute',
    right: 22,
    top: 22,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    gap: spacing.xl,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  cta: {
    width: '100%',
  },
});
