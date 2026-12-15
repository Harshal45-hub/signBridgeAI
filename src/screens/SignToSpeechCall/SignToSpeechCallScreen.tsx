import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RTCView } from 'react-native-webrtc';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppIcon } from '../../components/common/AppIcon';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { SpeakingWaveform } from '../../components/recognition/SpeakingWaveform';
import { CallControlBar } from '../../components/video/CallControlBar';
import { useVideoCall } from '../../hooks/useVideoCall';
import { ContinuousISLiMEngine } from '../../services/recognition/ISLRecognitionEngine';
import { speechService } from '../../services/speech/speechService';
import { useApp } from '../../store/AppContext';
import { radii, spacing, typography } from '../../theme';
import { RecognitionPipelineStatus, RootStackParamList } from '../../types';

type Props = NativeStackScreenProps<RootStackParamList, 'SignToSpeechCall'>;

const formatTimer = (sec: number): string => {
  const m = Math.floor(sec / 60)
    .toString()
    .padStart(2, '0');
  const s = (sec % 60).toString().padStart(2, '0');
  return `00:${m}:${s}`;
};

export const SignToSpeechCallScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors, settings, addCallHistory } = useApp();
  const participantName = route.params?.participantName ?? 'Peer Participant';
  const engineRef = useRef(new ContinuousISLiMEngine());

  const [recognizedText, setRecognizedText] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const handleRemoteSignText = useCallback(
    async (payload: { text: string; utteranceId: string }) => {
      setRecognizedText(payload.text);
      try {
        await speechService.speakWithCooldown(payload.text, payload.utteranceId, {
          rate: settings.speechSpeed,
          language: settings.language,
          voice: settings.ttsVoice,
        });
      } catch {
        // TTS failure handled cleanly without crashing call
      }
    },
    [settings.language, settings.speechSpeed, settings.ttsVoice],
  );

  const call = useVideoCall({
    initialRoomId: route.params?.roomId,
    onRemoteSignText: handleRemoteSignText,
  });

  useEffect(() => {
    speechService.initTts().catch(() => {});
    const unsubTts = speechService.onTtsState(evt => {
      setIsSpeaking(evt.state === 'speaking');
    });
    const engine = engineRef.current;
    engine.initialize().catch(() => {});
    return () => {
      unsubTts();
      engine.release();
    };
  }, []);

  const pipelineStatus = (
    !settings.enableSignRecognition
      ? 'idle'
      : isSpeaking
      ? 'speaking'
      : recognizedText
      ? 'recognized'
      : 'unavailable'
  ) as RecognitionPipelineStatus;

  const handleEndCall = async () => {
    const duration = call.elapsedSeconds;
    call.leaveCall();
    if (duration > 0) {
      await addCallHistory({
        id: `call_${Date.now()}`,
        participantName,
        mode: 'sign-to-speech',
        startedAt: new Date().toISOString(),
        durationSeconds: duration,
        status: 'completed',
        lastPhrase: recognizedText ?? undefined,
      });
    }
    navigation.goBack();
  };

  const statusBadgeLabel = (() => {
    if (!settings.enableSignRecognition) {
      return 'Sign Recognition Paused (Settings)';
    }
    switch (pipelineStatus) {
      case 'detecting':
        return 'Detecting signs...';
      case 'detected':
        return 'Sign Detected ✓';
      case 'recognized':
        return 'Sign Recognized';
      case 'speaking':
        return 'Speaking...';
      case 'uncertain':
        return 'Unable to recognize. Please repeat.';
      case 'unavailable':
      default:
        return 'Landmarks Ready • ISL Classifier Not Bundled';
    }
  })();

  if (!call.inCall) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn}>
            <AppIcon name="arrowLeft" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={[typography.h2, { color: colors.textPrimary }]}>
            Sign-to-Speech Call
          </Text>
          <View style={styles.headerBtn} />
        </View>

        <View style={[styles.joinCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[typography.h3, { color: colors.textPrimary }]}>Join or Create Room</Text>
          <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 4 }]}>
            Share the same Room Code with the second Android device on your network.
          </Text>
          <TextInput
            value={call.roomId}
            onChangeText={call.setRoomId}
            autoCapitalize="characters"
            placeholder="BRIDGE01"
            placeholderTextColor={colors.textMuted}
            style={[
              typography.h2,
              styles.roomInput,
              { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.background },
            ]}
          />
          <Text style={[typography.caption, { color: colors.textMuted, marginBottom: spacing.md }]}>
            Server: {settings.signallingServerUrl}
          </Text>
          {call.errorMessage ? (
            <Text style={[typography.caption, { color: colors.danger, marginBottom: spacing.md }]}>
              {call.errorMessage}
            </Text>
          ) : null}
          <PrimaryButton
            label={call.connectionState === 'connecting' ? 'Connecting...' : 'Join Video Call'}
            iconLeft="video"
            onPress={() => call.joinCall()}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.callBackground }]}>
      <View style={styles.header}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={handleEndCall}
          style={styles.headerBtn}
        >
          <AppIcon name="arrowLeft" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={[typography.h3, { color: '#FFFFFF' }]}>Room {call.roomId}</Text>
          <Text style={[typography.caption, { color: 'rgba(255,255,255,0.72)' }]}>
            {formatTimer(call.elapsedSeconds)} • {call.connectionState}
          </Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="End Call"
          onPress={handleEndCall}
          style={[styles.endCallBtn, { backgroundColor: colors.danger }]}
        >
          <AppIcon name="phoneOff" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <View style={styles.stage}>
        {call.remoteStream ? (
          <RTCView
            streamURL={call.remoteStream.toURL()}
            style={StyleSheet.absoluteFill}
            objectFit="cover"
          />
        ) : (
          <View style={styles.remoteVideoPlaceholder}>
            <AppIcon name="video" size={44} color="rgba(255,255,255,0.35)" />
            <Text style={[typography.bodyMedium, styles.stageHint]}>
              Waiting for peer in Room {call.roomId}
            </Text>
            {call.errorMessage ? (
              <Text style={[typography.caption, { color: '#FCA5A5', marginTop: 6, textAlign: 'center' }]}>
                {call.errorMessage}
              </Text>
            ) : null}
          </View>
        )}

        {!isFullscreen && call.localStream ? (
          <View style={styles.pipCard}>
            <RTCView
              streamURL={call.localStream.toURL()}
              style={StyleSheet.absoluteFill}
              objectFit="cover"
              mirror
              zOrder={1}
            />
          </View>
        ) : null}

        <View
          style={[
            styles.statusPill,
            {
              backgroundColor:
                pipelineStatus === 'recognized' || pipelineStatus === 'speaking'
                  ? colors.emerald
                  : 'rgba(91, 60, 230, 0.85)',
            },
          ]}
        >
          <Text style={[typography.label, { color: '#FFFFFF' }]}>{statusBadgeLabel}</Text>
        </View>
      </View>

      <View style={[styles.meaningCard, { backgroundColor: colors.surfaceDarkGlass }]}>
        <View style={[styles.meaningIcon, { backgroundColor: colors.primary }]}>
          <AppIcon name="hand" size={24} color="#FFFFFF" />
        </View>
        <View style={styles.meaningTextCol}>
          <Text style={[typography.caption, { color: '#C4B5FD' }]}>Detected Meaning:</Text>
          <Text style={[typography.h2, { color: '#FFFFFF', marginTop: 2 }]}>
            {recognizedText ?? 'No recognized sign yet'}
          </Text>
        </View>
        {isSpeaking ? (
          <TouchableOpacity
            accessibilityLabel="Stop speaking"
            onPress={() => speechService.stopSpeaking()}
            style={[styles.muteTtsBtn, { backgroundColor: colors.danger }]}
          >
            <AppIcon name="stop" size={16} color="#FFFFFF" />
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.speechStatusWrap}>
        <SpeakingWaveform active={isSpeaking} color={colors.primaryLight} />
        <Text style={[typography.caption, { color: '#DDD6FE', marginTop: 4 }]}>
          {isSpeaking ? 'Speaking...' : 'TTS speech idle'}
        </Text>
      </View>

      <CallControlBar
        isCameraOn={call.isCameraOn}
        isMicOn={call.isMicOn}
        isFullscreen={isFullscreen}
        onToggleCamera={call.toggleCamera}
        onToggleMic={call.toggleMic}
        onSwitchCamera={call.switchCamera}
        onToggleFullscreen={() => setIsFullscreen(v => !v)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    justifyContent: 'space-between',
  },
  joinCard: {
    marginVertical: 'auto',
    padding: spacing.xxl,
    borderRadius: radii.xl,
    borderWidth: 1,
  },
  roomInput: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    textAlign: 'center',
    letterSpacing: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  headerBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    alignItems: 'center',
  },
  endCallBtn: {
    width: 48,
    height: 36,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: {
    flex: 1,
    borderRadius: radii.xl,
    backgroundColor: '#1E1838',
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: spacing.sm,
  },
  remoteVideoPlaceholder: {
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  stageHint: {
    color: 'rgba(255,255,255,0.85)',
    marginTop: spacing.md,
    textAlign: 'center',
  },
  pipCard: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    width: 96,
    height: 128,
    borderRadius: radii.md,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  statusPill: {
    position: 'absolute',
    bottom: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
  },
  meaningCard: {
    borderRadius: radii.lg,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.35)',
  },
  meaningIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  meaningTextCol: {
    flex: 1,
  },
  muteTtsBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speechStatusWrap: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
});
