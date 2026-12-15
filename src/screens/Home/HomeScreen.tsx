import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppIcon, IconName } from '../../components/common/AppIcon';
import { useApp } from '../../store/AppContext';
import { createShadow, radii, spacing, typography } from '../../theme';
import { RootStackParamList } from '../../types';

export const HomeScreen: React.FC = () => {
  const { colors, settings } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const quickFeatures: Array<{
    label: string;
    icon: IconName;
    tint: string;
    onPress: () => void;
  }> = [
    {
      label: 'Call History',
      icon: 'clock',
      tint: colors.primary,
      onPress: () => navigation.navigate('MainTabs', { screen: 'History' } as never),
    },
    {
      label: 'Settings',
      icon: 'settings',
      tint: colors.teal,
      onPress: () => navigation.navigate('MainTabs', { screen: 'Settings' } as never),
    },
    {
      label: 'About',
      icon: 'info',
      tint: '#3B82F6',
      onPress: () => navigation.navigate('About'),
    },
  ];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Top bar */}
        <View style={styles.topBar}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Open About SignBridge AI"
            onPress={() => navigation.navigate('About')}
            style={[styles.iconCircle, { backgroundColor: colors.surface }]}
          >
            <AppIcon name="menu" size={22} color={colors.textPrimary} />
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="User Settings"
            onPress={() => navigation.navigate('MainTabs', { screen: 'Settings' } as never)}
            style={[
              styles.avatarCircle,
              createShadow(colors.shadow, 3),
              { backgroundColor: colors.primaryDark },
            ]}
          >
            <AppIcon name="user" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Greeting */}
        <View style={styles.greetingBlock}>
          <Text style={[typography.h1, { color: colors.textPrimary, fontSize: 27 }]}>
            Hello, {settings.userName}! 👋
          </Text>
          <Text style={[typography.body, { color: colors.textSecondary, marginTop: 4 }]}>
            Choose how you want to connect
          </Text>
        </View>

        {/* Primary Differentiator: Sign-to-Speech Video Call Card */}
        <TouchableOpacity
          activeOpacity={0.9}
          accessibilityRole="button"
          accessibilityLabel="Start Sign-to-Speech Video Call"
          onPress={() => navigation.navigate('SignToSpeechCall')}
          style={createShadow(colors.primaryDark, 8)}
        >
          <LinearGradient
            colors={[colors.gradientPrimaryStart, colors.gradientPrimaryEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            <View style={styles.cardIconWrap}>
              <AppIcon name="video" size={28} color="#FFFFFF" />
            </View>
            <View style={styles.cardTextCol}>
              <Text style={[typography.h2, { color: '#FFFFFF' }]}>
                Sign-to-Speech{'\n'}Video Call
              </Text>
              <Text style={[typography.caption, { color: 'rgba(255,255,255,0.86)', marginTop: 4 }]}>
                Use sign language, we’ll speak it for them.
              </Text>
            </View>
            <View style={styles.arrowPill}>
              <AppIcon name="arrowRight" size={18} color="#FFFFFF" />
            </View>
          </LinearGradient>
        </TouchableOpacity>

        {/* Secondary: Speech-to-Text Video Call Card */}
        <TouchableOpacity
          activeOpacity={0.9}
          accessibilityRole="button"
          accessibilityLabel="Start Speech-to-Text Video Call"
          onPress={() => navigation.navigate('SpeechToTextCall')}
          style={[createShadow(colors.teal, 5), { marginTop: spacing.lg }]}
        >
          <LinearGradient
            colors={[colors.gradientTealStart, colors.gradientTealEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.secondaryCard}
          >
            <View style={[styles.cardIconWrap, { backgroundColor: 'rgba(13, 148, 136, 0.2)' }]}>
              <AppIcon name="mic" size={28} color="#064E3B" />
            </View>
            <View style={styles.cardTextCol}>
              <Text style={[typography.h2, { color: '#064E3B' }]}>
                Speech-to-Text{'\n'}Video Call
              </Text>
              <Text style={[typography.caption, { color: '#065F46', marginTop: 4 }]}>
                Speak naturally, we’ll show live captions.
              </Text>
            </View>
            <View style={[styles.arrowPill, { backgroundColor: '#0F766E' }]}>
              <AppIcon name="arrowRight" size={18} color="#FFFFFF" />
            </View>
          </LinearGradient>
        </TouchableOpacity>

        {/* Quick Features */}
        <Text style={[typography.h3, styles.sectionTitle, { color: colors.textPrimary }]}>
          Quick Features
        </Text>
        <View style={styles.quickRow}>
          {quickFeatures.map(item => (
            <TouchableOpacity
              key={item.label}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              onPress={item.onPress}
              style={[
                styles.quickTile,
                createShadow(colors.shadow, 3),
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={[styles.quickIconCircle, { backgroundColor: colors.surfaceTint }]}>
                <AppIcon name={item.icon} size={22} color={item.tint} />
              </View>
              <Text style={[typography.label, { color: colors.textPrimary, marginTop: spacing.sm }]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Live Recognition Demo Shortcut */}
        <TouchableOpacity
          activeOpacity={0.88}
          accessibilityRole="button"
          accessibilityLabel="Open Live Translation Demo"
          onPress={() => navigation.navigate('RecognitionDemo')}
          style={[
            styles.demoBanner,
            createShadow(colors.shadow, 3),
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={[styles.quickIconCircle, { backgroundColor: colors.surfaceTint }]}>
            <AppIcon name="hand" size={22} color={colors.primary} />
          </View>
          <View style={styles.cardTextCol}>
            <Text style={[typography.h3, { color: colors.textPrimary }]}>
              Live Translation Demo
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Test ISL camera landmarks & speech output offline from calls
            </Text>
          </View>
          <AppIcon name="chevronRight" size={20} color={colors.textMuted} />
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxxl,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  greetingBlock: {
    marginTop: spacing.xs,
    marginBottom: spacing.xl,
  },
  heroCard: {
    borderRadius: radii.xl,
    padding: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 124,
  },
  secondaryCard: {
    borderRadius: radii.xl,
    padding: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 118,
  },
  cardIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.lg,
  },
  cardTextCol: {
    flex: 1,
  },
  arrowPill: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.sm,
  },
  sectionTitle: {
    marginTop: spacing.xxl,
    marginBottom: spacing.md,
  },
  quickRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  quickTile: {
    flex: 1,
    borderRadius: radii.lg,
    borderWidth: 1,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
  },
  quickIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoBanner: {
    marginTop: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
});
