import React from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppIcon, IconName } from '../../components/common/AppIcon';
import { SignBridgeLogo } from '../../components/common/SignBridgeLogo';
import { useApp } from '../../store/AppContext';
import { createShadow, radii, spacing, typography } from '../../theme';
import { RootStackParamList } from '../../types';

type Props = NativeStackScreenProps<RootStackParamList, 'About'>;

const KEY_FEATURES: Array<{
  title: string;
  subtitle: string;
  icon: IconName;
  bg: string;
  tint: string;
}> = [
  {
    title: 'Real-Time ISL Recognition',
    subtitle: 'Indian Sign Language (on-device landmarks)',
    icon: 'hand',
    bg: '#EDE9FE',
    tint: '#5B3CE6',
  },
  {
    title: 'AI-Powered Speech Output',
    subtitle: 'Your signs, our voice via Android TTS',
    icon: 'volume',
    bg: '#D1FAE5',
    tint: '#059669',
  },
  {
    title: 'Live Captions',
    subtitle: 'Speech-to-Text captions for everyone',
    icon: 'captions',
    bg: '#DBEAFE',
    tint: '#2563EB',
  },
  {
    title: 'Peer-to-Peer Video Calls',
    subtitle: 'WebRTC audio & video with Signalling',
    icon: 'video',
    bg: '#FFEDD5',
    tint: '#EA580C',
  },
];

export const AboutScreen: React.FC<Props> = ({ navigation }) => {
  const { colors } = useApp();

  const openPlaceholder = (title: string, message: string) => {
    Alert.alert(title, message);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.topBar}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
        >
          <AppIcon name="arrowLeft" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[typography.h2, { color: colors.textPrimary }]}>About</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <LinearGradient
          colors={[colors.gradientPrimaryStart, colors.gradientPrimaryEnd]}
          style={[styles.heroCard, createShadow(colors.primaryDark, 8)]}
        >
          <SignBridgeLogo size={92} />
          <Text style={[typography.h1, { color: '#FFFFFF', marginTop: spacing.md }]}>
            SignBridge AI
          </Text>
          <Text style={[typography.caption, { color: '#DDD6FE', marginTop: 2 }]}>
            Connect Beyond Words
          </Text>
          <Text style={[typography.body, styles.aboutBody]}>
            An AI-assisted video calling app for accessible communication using Indian Sign
            Language (ISL).
          </Text>

          <View style={styles.versionBox}>
            <Text style={[typography.bodyMedium, { color: '#FFFFFF' }]}>Version 1.0.0</Text>
            <Text style={[typography.caption, { color: '#DDD6FE', marginTop: 2 }]}>
              Prototype Build • Student Zero-Budget Project
            </Text>
          </View>

          <View style={styles.linksRow}>
            <TouchableOpacity
              onPress={() =>
                openPlaceholder(
                  'Privacy Policy (Placeholder)',
                  'Placeholder: Final legal privacy policy to be added before public release. Calls are not recorded by default.',
                )
              }
            >
              <Text style={[typography.label, styles.linkText]}>Privacy Policy</Text>
            </TouchableOpacity>
            <Text style={styles.linkDivider}>|</Text>
            <TouchableOpacity
              onPress={() =>
                openPlaceholder(
                  'Help (Placeholder)',
                  'Placeholder: User guide and troubleshooting documentation will be linked here.',
                )
              }
            >
              <Text style={[typography.label, styles.linkText]}>Help</Text>
            </TouchableOpacity>
            <Text style={styles.linkDivider}>|</Text>
            <TouchableOpacity
              onPress={() =>
                openPlaceholder(
                  'Contact (Placeholder)',
                  'Placeholder: Team contact details to be provided by the project owner.',
                )
              }
            >
              <Text style={[typography.label, styles.linkText]}>Contact</Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>

        <Text style={[typography.h3, styles.featuresHeading, { color: colors.textPrimary }]}>
          Key Features
        </Text>

        {KEY_FEATURES.map(item => (
          <View
            key={item.title}
            style={[
              styles.featureRow,
              createShadow(colors.shadow, 2),
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.featureIcon, { backgroundColor: item.bg }]}>
              <AppIcon name={item.icon} size={22} color={item.tint} />
            </View>
            <View style={styles.flexOne}>
              <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>
                {item.title}
              </Text>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                {item.subtitle}
              </Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxxl,
  },
  heroCard: {
    borderRadius: radii.xl,
    padding: spacing.xxl,
    alignItems: 'center',
  },
  aboutBody: {
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
    marginTop: spacing.md,
  },
  versionBox: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radii.md,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    width: '100%',
  },
  linksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.lg,
    gap: spacing.md,
  },
  linkText: {
    color: '#FFFFFF',
    textDecorationLine: 'underline',
  },
  linkDivider: {
    color: 'rgba(255,255,255,0.5)',
  },
  featuresHeading: {
    marginTop: spacing.xxl,
    marginBottom: spacing.md,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    marginBottom: spacing.md,
    gap: spacing.md,
  },
  featureIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexOne: {
    flex: 1,
  },
});
