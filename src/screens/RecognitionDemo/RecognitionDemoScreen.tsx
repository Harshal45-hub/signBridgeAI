import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppIcon } from '../../components/common/AppIcon';
import { PrimaryButton } from '../../components/common/PrimaryButton';
import {
  SignCameraPreview,
  useSignCameraLandmarks,
} from '../../components/video/NativeSignCamera';
import {
  ContinuousISLiMEngine,
  LandmarkFrame,
} from '../../services/recognition/ISLRecognitionEngine';
import { speechService } from '../../services/speech/speechService';
import { useApp } from '../../store/AppContext';
import { createShadow, radii, spacing, typography } from '../../theme';
import { RecognitionPipelineStatus, RootStackParamList } from '../../types';
import { requestCameraPermission } from '../../utils/permissions';

type Props = NativeStackScreenProps<RootStackParamList, 'RecognitionDemo'>;

export const RecognitionDemoScreen: React.FC<Props> = ({ navigation }) => {
  const { colors, settings } = useApp();
  const engineRef = useRef(new ContinuousISLiMEngine());

  const [hasPermission, setHasPermission] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isFrontCamera, setIsFrontCamera] = useState(true);
  const [debugMode, setDebugMode] = useState(false);
  const [landmarks, setLandmarks] = useState<LandmarkFrame | null>(null);
  const [status, setStatus] = useState<RecognitionPipelineStatus>('idle');
  const [statusDetail, setStatusDetail] = useState<string>('Initializing ISLiM continuous model...');
  const [recognizedText, setRecognizedText] = useState<string | null>(null);
  const [partialText, setPartialText] = useState<string | null>(null);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [inferenceMs, setInferenceMs] = useState<number | null>(null);
  const [rawPrediction, setRawPrediction] = useState<string>('—');
  const [landmarksChanging, setLandmarksChanging] = useState<boolean>(false);
  const [tensorChanging, setTensorChanging] = useState<boolean>(false);
  const [tensorSummary, setTensorSummary] = useState<string>('—');
  const [sampleCompare, setSampleCompare] = useState<string | null>(null);

  useEffect(() => {
    speechService.initTts().catch(() => {});
    const engine = engineRef.current;
    engine.initialize().then(res => {
      setIsInitializing(false);
      if (res.ready) {
        setStatusDetail('ISLiM ready. Tap Start Recognition and sign naturally.');
      } else {
        setStatus('unavailable');
        setStatusDetail(res.reason || 'ISLiM model unavailable.');
      }
    });
    return () => {
      engine.release();
      speechService.stopSpeaking().catch(() => {});
    };
  }, []);

  const handleLandmarks = useCallback(
    async (frame: LandmarkFrame) => {
      setLandmarks(frame);
      const res = await engineRef.current.processLandmarks(frame);
      setStatus(engineRef.current.getRecognitionStatus());
      if (!res) return;

      if (res.metrics?.totalMs) {
        setInferenceMs(Math.round(res.metrics.totalMs));
      }
      if (res.landmarksChanging !== undefined) {
        setLandmarksChanging(res.landmarksChanging);
      }
      if (res.tensorStats) {
        setTensorChanging(res.tensorStats.changing);
        setTensorSummary(
          `nz=${res.tensorStats.nonZeroPct.toFixed(0)}% mean=${res.tensorStats.mean.toFixed(2)} hash=${res.tensorStats.hash}`,
        );
      }
      if (res.rawTokenIds) {
        setRawPrediction(`${res.rawTokenIds} "${res.recognizedText}"`);
      }

      if (res.status === 'partial' && res.recognizedText) {
        setPartialText(res.recognizedText);
        setConfidence(res.confidence);
        setStatusDetail('Processing continuous signing sequence...');
      } else if (res.status === 'final' && res.recognizedText) {
        setPartialText(null);
        setRecognizedText(res.recognizedText);
        setConfidence(res.confidence);
        setStatusDetail(
          res.requiresConfirmation
            ? 'Low confidence — please verify or repeat.'
            : `Final sentence (${Math.round(res.metrics?.totalMs || 0)}ms)`,
        );
        speechService
          .speakWithCooldown(res.recognizedText, res.utteranceId, {
            rate: settings.speechSpeed,
            language: settings.language,
            voice: settings.ttsVoice,
          })
          .catch(() => {});
      } else if (res.status === 'uncertain') {
        setPartialText(null);
        setRecognizedText(null);
        setConfidence(res.confidence);
        setStatusDetail('Recognition uncertain. Please repeat.');
      }
    },
    [settings.language, settings.speechSpeed, settings.ttsVoice],
  );

  const handleCameraError = useCallback((message: string) => {
    setStatus('unavailable');
    setStatusDetail(message);
  }, []);

  useSignCameraLandmarks(isRunning && hasPermission, handleLandmarks, handleCameraError);

  const toggleRecognition = async () => {
    if (!isRunning) {
      const granted = await requestCameraPermission();
      if (!granted) {
        Alert.alert(
          'Camera Permission Denied',
          'Camera access is required for continuous holistic landmark extraction.',
        );
        return;
      }
      setHasPermission(true);
      engineRef.current.start();
      setIsRunning(true);
      setStatus(engineRef.current.isModelLoaded ? 'detecting' : 'unavailable');
      setStatusDetail('Detecting signs... Pause briefly after a sentence.');
    } else {
      engineRef.current.stop();
      setIsRunning(false);
      setLandmarks(null);
      setPartialText(null);
      setStatus('idle');
      setStatusDetail('Recognition stopped.');
    }
  };

  const runTwoSampleTest = async () => {
    setSampleCompare('Running Sample 0 vs Sample 1...');
    try {
      const s0 = await engineRef.current.runSampleDiagnostic(0);
      const s1 = await engineRef.current.runSampleDiagnostic(1);
      setSampleCompare(
        `S0(${Math.round(s0?.metrics?.totalMs || 0)}ms): ${s0?.rawTokenIds} "${s0?.recognizedText}"\n` +
          `S1(${Math.round(s1?.metrics?.totalMs || 0)}ms): ${s1?.rawTokenIds} "${s1?.recognizedText}"`,
      );
    } catch (err: any) {
      setSampleCompare(`Sample test error: ${err?.message || 'failed'}`);
    }
  };

  const handleSpeak = async () => {
    if (!recognizedText) return;
    try {
      await speechService.speakWithCooldown(recognizedText, `demo_${Date.now()}`, {
        rate: settings.speechSpeed,
        language: settings.language,
        voice: settings.ttsVoice,
      });
    } catch (err: any) {
      Alert.alert('Text-to-Speech Error', err?.message || 'Unable to speak text.');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.callBackground }]}>
      <View style={styles.topRow}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
        >
          <AppIcon name="arrowLeft" size={22} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={[styles.livePill, { backgroundColor: 'rgba(91, 60, 230, 0.9)' }]}>
          <AppIcon name="spark" size={14} color="#FFFFFF" />
          <Text style={[typography.label, { color: '#FFFFFF', marginLeft: 6 }]}>
            Continuous ISL (ISLiM)
          </Text>
        </View>

        <View style={styles.topActions}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Toggle developer debug overlay"
            onPress={() => setDebugMode(v => !v)}
            style={[
              styles.debugBtn,
              { backgroundColor: debugMode ? colors.emerald : 'rgba(255,255,255,0.16)' },
            ]}
          >
            <Text style={[typography.label, { color: '#FFFFFF' }]}>
              {debugMode ? 'Debug ON' : 'Debug'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Switch camera"
            onPress={() => setIsFrontCamera(v => !v)}
            style={styles.backBtn}
          >
            <AppIcon name="switchCamera" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.previewBox}>
        {isRunning && hasPermission ? (
          <SignCameraPreview
            isActive={isRunning}
            isFrontCamera={isFrontCamera}
            extractLandmarks={settings.enableSignRecognition}
            landmarks={landmarks}
            debugMode={debugMode}
          />
        ) : (
          <View style={styles.placeholderCenter}>
            <AppIcon name="hand" size={48} color="rgba(255,255,255,0.4)" />
            <Text style={[typography.bodyMedium, styles.previewTitle]}>
              {isInitializing ? 'Loading ISLiM Models...' : 'Camera Preview Paused'}
            </Text>
            <Text style={[typography.caption, styles.previewSub]}>{statusDetail}</Text>
          </View>
        )}

        {isRunning && landmarks?.ready ? (
          <View style={styles.telemetryPill}>
            <Text style={[typography.label, { color: '#A7F3D0' }]}>
              H:{landmarks.handCount} • P:{landmarks.posePointCount} • F:{landmarks.facePointCount ?? 0} •{' '}
              {Math.round(landmarks.latencyMs)}ms
              {inferenceMs ? ` | ISLiM ${inferenceMs}ms` : ''}
            </Text>
          </View>
        ) : null}

        {debugMode ? (
          <View style={styles.debugPanel}>
            <View style={styles.debugHeaderRow}>
              <Text style={[typography.label, { color: '#FDE047' }]}>
                Temporary Debug Dashboard
              </Text>
              <TouchableOpacity onPress={runTwoSampleTest} style={styles.sampleTestBtn}>
                <Text style={[typography.label, { color: '#120E24' }]}>Test Sample 0 vs 1</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.debugLine}>
              Camera: {isRunning && hasPermission ? 'Active' : 'Inactive'} | Frame ID: #
              {landmarks?.frameId ?? 0} ({landmarks?.frameWidth ?? 0}x{landmarks?.frameHeight ?? 0},{' '}
              {landmarks?.frameHash ?? '—'})
            </Text>
            <Text style={styles.debugLine}>
              Hand landmarks: {landmarks && landmarks.handCount > 0 ? 'Detected' : 'Not detected'} |
              Landmark values changing: {landmarksChanging ? 'Yes' : 'No'}
            </Text>
            <Text style={styles.debugLine}>
              Input tensor changing: {tensorChanging ? 'Yes' : 'No'} ({tensorSummary})
            </Text>
            <Text style={styles.debugLine}>
              Model initialized: {!isInitializing ? 'Yes' : 'No'} | Checkpoint loaded:{' '}
              {engineRef.current.isModelLoaded ? 'Yes' : 'No'} | Inference running:{' '}
              {engineRef.current.isInferenceRunning() ? 'Yes' : 'No'}
            </Text>
            <Text style={styles.debugLine}>Raw prediction: {rawPrediction}</Text>
            <Text style={styles.debugLine}>
              Decoded translation: {recognizedText ?? partialText ?? '—'} | Latency:{' '}
              {inferenceMs ? `${inferenceMs} ms` : '—'}
            </Text>
            {sampleCompare ? (
              <Text style={[styles.debugLine, { color: '#A7F3D0', marginTop: 4 }]}>
                {sampleCompare}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>

      <View style={[styles.outputSheet, { backgroundColor: colors.background }]}>
        <View
          style={[
            styles.infoCard,
            createShadow(colors.shadow, 3),
            { backgroundColor: colors.surfaceTint, borderColor: colors.border },
          ]}
        >
          <View style={[styles.cardBadge, { backgroundColor: colors.primary }]}>
            <AppIcon name="hand" size={22} color="#FFFFFF" />
          </View>
          <View style={styles.flexOne}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Translated Sentence ({status})
            </Text>
            <Text style={[typography.h3, { color: colors.textPrimary, marginTop: 2 }]}>
              {partialText
                ? `${partialText} ...`
                : recognizedText ?? 'Sign naturally, then pause briefly'}
            </Text>
            <Text style={[typography.caption, { color: colors.textMuted, marginTop: 2 }]}>
              {confidence !== null
                ? `Confidence: ${Math.round(confidence * 100)}% • ${statusDetail}`
                : statusDetail}
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.infoCard,
            createShadow(colors.shadow, 3),
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={[styles.cardBadge, { backgroundColor: '#2563EB' }]}>
            <AppIcon name="volume" size={22} color="#FFFFFF" />
          </View>
          <View style={styles.flexOne}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Spoken Output ({settings.speechSpeed.toFixed(1)}x)
            </Text>
            <Text style={[typography.bodyMedium, { color: colors.textPrimary, marginTop: 2 }]}>
              {recognizedText ?? 'Awaiting finalized utterance'}
            </Text>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Speak recognized text"
            disabled={!recognizedText}
            onPress={handleSpeak}
            style={[
              styles.speakChip,
              { backgroundColor: recognizedText ? colors.teal : colors.border },
            ]}
          >
            <AppIcon name="volume" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <PrimaryButton
          label={isRunning ? 'Stop Recognition' : isInitializing ? 'Loading Models...' : 'Start Recognition'}
          iconLeft={isRunning ? 'stop' : 'play'}
          variant={isRunning ? 'danger' : 'primary'}
          disabled={!settings.enableSignRecognition || isInitializing}
          onPress={toggleRecognition}
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topRow: {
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
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  debugBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  debugPanel: {
    position: 'absolute',
    bottom: spacing.md,
    left: spacing.md,
    right: spacing.md,
    backgroundColor: 'rgba(12, 9, 24, 0.84)',
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.45)',
  },
  debugLine: {
    color: '#F3F4F6',
    fontSize: 12,
    lineHeight: 17,
  },
  debugHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sampleTestBtn: {
    backgroundColor: '#FDE047',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
  },
  previewBox: {
    flex: 1,
    margin: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: '#1E1838',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.45)',
    overflow: 'hidden',
    position: 'relative',
  },
  placeholderCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  previewTitle: {
    color: '#FFFFFF',
    marginTop: spacing.md,
    textAlign: 'center',
  },
  previewSub: {
    color: 'rgba(255,255,255,0.65)',
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  telemetryPill: {
    position: 'absolute',
    top: spacing.md,
    alignSelf: 'center',
    backgroundColor: 'rgba(15, 11, 30, 0.8)',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
  },
  outputSheet: {
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    padding: spacing.xl,
    gap: spacing.md,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexOne: {
    flex: 1,
  },
  speakChip: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
