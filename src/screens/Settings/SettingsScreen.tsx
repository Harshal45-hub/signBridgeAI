import React from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppIcon } from '../../components/common/AppIcon';
import { useApp } from '../../store/AppContext';
import { createShadow, radii, spacing, typography } from '../../theme';
import { RootStackParamList, SupportedLanguage, TtsVoiceOption } from '../../types';

const LANGUAGES: SupportedLanguage[] = ['English (India)', 'Hindi', 'English (US)'];
const VOICES: TtsVoiceOption[] = ['Female Voice', 'Male Voice', 'System Default'];

export const SettingsScreen: React.FC = () => {
  const { colors, settings, updateSettings } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const cycleLanguage = () => {
    const idx = LANGUAGES.indexOf(settings.language);
    updateSettings({ language: LANGUAGES[(idx + 1) % LANGUAGES.length] });
  };

  const cycleVoice = () => {
    const idx = VOICES.indexOf(settings.ttsVoice);
    updateSettings({ ttsVoice: VOICES[(idx + 1) % VOICES.length] });
  };

  const adjustSpeed = (delta: number) => {
    const next = Math.min(2.0, Math.max(0.5, Number((settings.speechSpeed + delta).toFixed(1))));
    updateSettings({ speechSpeed: next });
  };

  const showPermissionsInfo = () => {
    Alert.alert(
      'Permissions & Privacy',
      '• Camera: Used only during calls and the Live Translation demo for on-device landmark extraction.\n• Microphone: Used for WebRTC audio and Android SpeechRecognizer captions.\n• Calls are not recorded by default. Android SpeechRecognizer may process audio via your device’s speech service.',
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <AppIcon name="settings" size={24} color={colors.primaryDark} />
          <Text style={[typography.h1, { color: colors.textPrimary, marginLeft: spacing.sm }]}>
            Settings
          </Text>
        </View>

        <Text style={[typography.h3, styles.sectionTitle, { color: colors.textPrimary }]}>
          App Preferences
        </Text>

        <View
          style={[
            styles.card,
            createShadow(colors.shadow, 3),
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {/* Display Name */}
          <View style={[styles.serverBox, { borderBottomColor: colors.border, borderBottomWidth: 1 }]}>
            <Text style={[typography.bodyMedium, { color: colors.textPrimary, marginBottom: 6 }]}>
              Display Name
            </Text>
            <TextInput
              value={settings.userName}
              onChangeText={val => updateSettings({ userName: val })}
              placeholder="Your name"
              placeholderTextColor={colors.textMuted}
              style={[
                typography.body,
                styles.serverInput,
                {
                  color: colors.textPrimary,
                  borderColor: colors.border,
                  backgroundColor: colors.background,
                },
              ]}
            />
          </View>

          {/* Language */}
          <TouchableOpacity
            accessibilityRole="button"
            onPress={cycleLanguage}
            style={[styles.row, { borderBottomColor: colors.border }]}
          >
            <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>Language</Text>
            <View style={styles.rowRight}>
              <Text style={[typography.body, { color: colors.primary }]}>{settings.language}</Text>
              <AppIcon name="chevronRight" size={18} color={colors.textMuted} />
            </View>
          </TouchableOpacity>

          {/* Speech Speed */}
          <View style={[styles.row, { borderBottomColor: colors.border }]}>
            <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>
              Speech Speed
            </Text>
            <View style={styles.stepper}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Decrease speech speed"
                onPress={() => adjustSpeed(-0.1)}
                style={[styles.stepBtn, { backgroundColor: colors.surfaceTint }]}
              >
                <Text style={[typography.h3, { color: colors.primaryDark }]}>-</Text>
              </TouchableOpacity>
              <Text style={[typography.bodyMedium, styles.speedVal, { color: colors.textPrimary }]}>
                {settings.speechSpeed.toFixed(1)}x
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Increase speech speed"
                onPress={() => adjustSpeed(0.1)}
                style={[styles.stepBtn, { backgroundColor: colors.surfaceTint }]}
              >
                <Text style={[typography.h3, { color: colors.primaryDark }]}>+</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* TTS Voice */}
          <TouchableOpacity
            accessibilityRole="button"
            onPress={cycleVoice}
            style={[styles.row, { borderBottomColor: colors.border }]}
          >
            <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>TTS Voice</Text>
            <View style={styles.rowRight}>
              <Text style={[typography.body, { color: colors.primary }]}>{settings.ttsVoice}</Text>
              <AppIcon name="chevronRight" size={18} color={colors.textMuted} />
            </View>
          </TouchableOpacity>

          {/* Enable Captions */}
          <View style={[styles.row, { borderBottomColor: colors.border }]}>
            <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>
              Enable Captions
            </Text>
            <Switch
              value={settings.enableCaptions}
              onValueChange={val => updateSettings({ enableCaptions: val })}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>

          {/* Enable Sign Recognition */}
          <View style={[styles.row, { borderBottomColor: colors.border }]}>
            <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>
              Enable Sign Recognition
            </Text>
            <Switch
              value={settings.enableSignRecognition}
              onValueChange={val => updateSettings({ enableSignRecognition: val })}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>

          {/* High Contrast Mode */}
          <View style={[styles.row, { borderBottomWidth: 0 }]}>
            <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>
              High Contrast Mode
            </Text>
            <Switch
              value={settings.highContrastMode}
              onValueChange={val => updateSettings({ highContrastMode: val })}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        <Text style={[typography.h3, styles.sectionTitle, { color: colors.textPrimary }]}>
          Privacy & Info
        </Text>

        <View
          style={[
            styles.card,
            createShadow(colors.shadow, 3),
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={[styles.row, { borderBottomColor: colors.border }]}>
            <View style={styles.flexOne}>
              <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>
                On-Device Landmark Processing
              </Text>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                Keep camera frames & landmarks local
              </Text>
            </View>
            <Switch
              value={settings.onDeviceProcessingOnly}
              onValueChange={val => updateSettings({ onDeviceProcessingOnly: val })}
              trackColor={{ false: colors.border, true: colors.teal }}
              thumbColor="#FFFFFF"
            />
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            onPress={showPermissionsInfo}
            style={[styles.row, { borderBottomColor: colors.border }]}
          >
            <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>
              Permissions & Data Handling
            </Text>
            <AppIcon name="chevronRight" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => navigation.navigate('About')}
            style={[styles.row, { borderBottomColor: colors.border }]}
          >
            <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>
              About SignBridge AI (v1.0.0)
            </Text>
            <AppIcon name="chevronRight" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <View style={[styles.serverBox, { borderBottomWidth: 0 }]}>
            <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>
              Signalling Server URL
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary, marginBottom: 6 }]}>
              Use your laptop’s Wi-Fi LAN IP (e.g. http://192.168.1.50:3001)
            </Text>
            <TextInput
              value={settings.signallingServerUrl}
              onChangeText={val => updateSettings({ signallingServerUrl: val })}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="http://localhost:3001"
              placeholderTextColor={colors.textMuted}
              style={[
                typography.body,
                styles.serverInput,
                {
                  color: colors.textPrimary,
                  borderColor: colors.border,
                  backgroundColor: colors.background,
                },
              ]}
            />
          </View>
        </View>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  sectionTitle: {
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  card: {
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md + 2,
    borderBottomWidth: 1,
    minHeight: 54,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speedVal: {
    minWidth: 42,
    textAlign: 'center',
  },
  flexOne: {
    flex: 1,
    paddingRight: spacing.md,
  },
  serverBox: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  serverInput: {
    borderWidth: 1,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
});
