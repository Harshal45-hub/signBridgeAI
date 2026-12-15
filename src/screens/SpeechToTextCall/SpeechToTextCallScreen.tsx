import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RTCView } from 'react-native-webrtc';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppIcon } from '../../components/common/AppIcon';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import { CallControlBar } from '../../components/video/CallControlBar';
import { useVideoCall } from '../../hooks/useVideoCall';
import { speechService } from '../../services/speech/speechService';
import { useApp } from '../../store/AppContext';
import { radii, spacing, typography } from '../../theme';
import { RootStackParamList } from '../../types';

type Props = NativeStackScreenProps<RootStackParamList, 'SpeechToTextCall'>;

const formatTimer = (sec: number): string => {
  const m = Math.floor(sec / 60)
    .toString()
    .padStart(2, '0');
  const s = (sec % 60).toString().padStart(2, '0');
  return `00:${m}:${s}`;
};

export const SpeechToTextCallScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors, settings, addCallHistory } = useApp();
  const participantName = route.params?.participantName ?? 'Peer Participant';

  const [localTranscript, setLocalTranscript] = useState<string | null>(null);
  const [deafCaptionText, setDeafCaptionText] = useState<string | null>(null);
  const [sttStatus, setSttStatus] = useState<string>('Tap mic caption button to start');
  const [isListening, setIsListening] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const handleRemoteCaption = useCallback(
    (payload: { text: string; isFinal: boolean }) => {
      if (settings.enableCaptions) {
        setDeafCaptionText(payload.text);
      }
    },
    [settings.enableCaptions],
  );

  const call = useVideoCall({
    initialRoomId: route.params?.roomId,
    onRemoteCaption: handleRemoteCaption,
  });

  const { sendSpeechCaption } = call;

  useEffect(() => {
    const unsubRes = speechService.onSttResult(evt => {
      setLocalTranscript(evt.text);
      sendSpeechCaption(evt.text, evt.isFinal);
      if (evt.isFinal) {
        setIsListening(false);
      }
    });
    const unsubState = speechService.onSttState(evt => {
      if (evt.error) {
        setSttStatus(evt.error);
        setIsListening(false);
      } else {
        setSttStatus(evt.state);
      }
    });
    return () => {
      unsubRes();
      unsubState();
    };
  }, [sendSpeechCaption]);

  const toggleSpeechCapture = async () => {
    if (isListening) {
      await speechService.stopListening();
      setIsListening(false);
      return;
    }
    try {
      const available = await speechService.isSpeechRecognitionAvailable();
      if (!available) {
        setSttStatus('Android SpeechRecognizer service unavailable on this device.');
        return;
      }
      setIsListening(true);
      await speechService.startListening(settings.language);
    } catch (err: any) {
      setIsListening(false);
      setSttStatus(err?.message || 'Unable to start speech recognition.');
    }
  };

  const handleEndCall = async () => {
    const duration = call.elapsedSeconds;
    call.leaveCall();
    if (duration > 0) {
      await addCallHistory({
        id: `call_${Date.now()}`,
        participantName,
        mode: 'speech-to-text',
        startedAt: new Date().toISOString(),
        durationSeconds: duration,
        status: 'completed',
        lastPhrase: deafCaptionText ?? localTranscript ?? undefined,
      });
    }
    navigation.goBack();
  };

  if (!call.inCall) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn}>
            <AppIcon name="arrowLeft" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={[typography.h2, { color: colors.textPrimary }]}>
            Speech-to-Text Call
          </Text>
          <View style={styles.headerBtn} />
        </View>

        <View style={[styles.joinCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[typography.h3, { color: colors.textPrimary }]}>Join or Create Room</Text>
          <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 4 }]}>
            Note: Android SpeechRecognizer may require an installed speech service and internet access.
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
            iconLeft="mic"
            variant="secondary"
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
            <AppIcon name="mic" size={44} color="rgba(255,255,255,0.35)" />
            <Text style={[typography.bodyMedium, styles.stageHint]}>
              Waiting for peer in Room {call.roomId}
            </Text>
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

        <TouchableOpacity
          activeOpacity={0.88}
          onPress={toggleSpeechCapture}
          style={[styles.micCard, { backgroundColor: colors.surfaceDarkGlass }]}
        >
          <View
            style={[
              styles.micBadge,
              { backgroundColor: isListening ? colors.emerald : colors.primary },
            ]}
          >
            <AppIcon name={isListening ? 'mic' : 'micOff'} size={18} color="#FFFFFF" />
          </View>
          <View style={styles.flexOne}>
            <Text style={[typography.label, { color: '#C4B5FD' }]}>
              You ({isListening ? 'Listening...' : sttStatus}):
            </Text>
            <Text style={[typography.bodyMedium, { color: '#FFFFFF' }]}>
              {localTranscript ?? 'Tap here to transcribe your speech'}
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      <View
        style={[
          styles.captionCard,
          { backgroundColor: colors.surfaceTint, borderColor: colors.border },
        ]}
      >
        <View style={[styles.captionIcon, { backgroundColor: colors.primary }]}>
          <AppIcon name="captions" size={22} color="#FFFFFF" />
        </View>
        <View style={styles.flexOne}>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Caption for Deaf User:
          </Text>
          <Text style={[typography.h2, { color: colors.textPrimary, marginTop: 2 }]}>
            {!settings.enableCaptions
              ? 'Captions disabled in Settings'
              : deafCaptionText ?? 'Waiting for spoken captions...'}
          </Text>
        </View>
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
  micCard: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    bottom: spacing.md,
    borderRadius: radii.lg,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  micBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexOne: {
    flex: 1,
  },
  captionCard: {
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  captionIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
