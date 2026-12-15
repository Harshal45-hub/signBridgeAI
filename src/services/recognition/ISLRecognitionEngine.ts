import { NativeModules, Platform } from 'react-native';
import { RecognitionPipelineStatus } from '../../types';

const { SignBridgeISLiM } = NativeModules;

export interface LandmarkPoint {
  x: number;
  y: number;
  z: number;
}

export interface HeadPose {
  pitch?: number;
  yaw?: number;
  roll?: number;
}

export interface NonManualSignals {
  browRaise?: number;
  browFurrow?: number;
  mouthOpen?: number;
  eyeBlink?: number;
}

export interface LandmarkFrame {
  ready: boolean;
  error?: string;
  frameId?: number;
  frameWidth?: number;
  frameHeight?: number;
  frameHash?: string;
  handCount: number;
  posePointCount: number;
  faceDetected?: boolean;
  facePointCount?: number;
  hands: LandmarkPoint[][];
  handedness: string[];
  pose: LandmarkPoint[];
  faceLips?: LandmarkPoint[];
  faceEyes?: LandmarkPoint[];
  faceEyebrows?: LandmarkPoint[];
  headPose?: HeadPose;
  nonManualSignals?: NonManualSignals;
  keypoints94x4?: number[];
  latencyMs: number;
  timestamp: number;
}

export interface TensorStatsInfo {
  min: number;
  max: number;
  mean: number;
  std: number;
  nonZeroPct: number;
  hasNaN: boolean;
  hash: string;
  changing: boolean;
}

export interface StructuredISLTranslation {
  utteranceId: string;
  recognizedText: string;
  rawTokenIds?: string;
  alternatives: string[];
  confidence: number;
  status: 'partial' | 'final' | 'uncertain' | 'detecting' | 'unavailable';
  language: 'en';
  requiresConfirmation: boolean;
  landmarksChanging?: boolean;
  tensorStats?: TensorStatsInfo;
  metrics?: {
    preprocessMs: number;
    encoderMs: number;
    decoderMs: number;
    totalMs: number;
    frameCount: number;
    faceActiveFrames: number;
    modelFacialInputActive: boolean;
  };
}

export interface ContinuousISLRecognitionEngine {
  readonly modelName: string;
  readonly isModelLoaded: boolean;
  initialize(): Promise<{ ready: boolean; reason?: string }>;
  start(): void;
  processLandmarks(frame: LandmarkFrame): Promise<StructuredISLTranslation | null>;
  getPartialTranslation(): string;
  getFinalTranslation(): string;
  getConfidence(): number;
  getRecognitionStatus(): RecognitionPipelineStatus;
  resetSequence(): void;
  stop(): void;
  release(): void;
}

const PARTIAL_INTERVAL_FRAMES = 18;
const PAUSE_FINALIZE_MS = 950;
const MIN_FRAMES_FOR_FINAL = 12;
const UTTERANCE_COOLDOWN_MS = 2500;

/**
 * Continuous ISL recognition engine backed by native ISLiM PyTorch Mobile (.ptl).
 * Extracts 94 MediaPipe Holistic keypoints -> temporal buffer -> Conv1D+Transformer+T5-small.
 */
export class ContinuousISLiMEngine implements ContinuousISLRecognitionEngine {
  readonly modelName = 'ISLiM Continuous ISL (Conv1D + Transformer + T5-small)';
  isModelLoaded = false;

  private active = false;
  private isInferring = false;
  private activeFrames = 0;
  private lastHandSeenAt = 0;
  private partialText = '';
  private finalText = '';
  private confidence = 0;
  private status: RecognitionPipelineStatus = 'idle';
  private lastFinalText = '';
  private lastFinalAt = 0;

  async initialize(): Promise<{ ready: boolean; reason?: string }> {
    if (Platform.OS !== 'android' || !SignBridgeISLiM) {
      this.isModelLoaded = false;
      this.status = 'unavailable';
      return { ready: false, reason: 'Native ISLiM module is only available on Android.' };
    }
    try {
      const res = await SignBridgeISLiM.initialize();
      this.isModelLoaded = Boolean(res?.ready);
      if (!this.isModelLoaded) {
        this.status = 'unavailable';
        return { ready: false, reason: res?.error || 'Failed to load ISLiM .ptl models.' };
      }
      return { ready: true };
    } catch (err: any) {
      this.isModelLoaded = false;
      this.status = 'unavailable';
      return { ready: false, reason: err?.message || 'ISLiM initialization failed.' };
    }
  }

  start(): void {
    this.active = true;
    this.activeFrames = 0;
    this.lastHandSeenAt = 0;
    this.partialText = '';
    this.status = this.isModelLoaded ? 'detecting' : 'unavailable';
    SignBridgeISLiM?.resetSequence?.();
  }

  async processLandmarks(frame: LandmarkFrame): Promise<StructuredISLTranslation | null> {
    if (!this.active) return null;

    if (!frame.ready || !this.isModelLoaded) {
      this.status = 'unavailable';
      return {
        utteranceId: `unavail_${Date.now()}`,
        recognizedText: '',
        alternatives: [],
        confidence: 0,
        status: 'unavailable',
        language: 'en',
        requiresConfirmation: true,
      };
    }

    const now = Date.now();
    const hasHands = frame.handCount > 0;

    if (hasHands && frame.keypoints94x4 && frame.keypoints94x4.length === 94 * 4) {
      this.lastHandSeenAt = now;
      this.activeFrames += 1;
      SignBridgeISLiM.appendLandmarkFrame(frame.keypoints94x4);
      if (this.status === 'idle' || this.status === 'detecting') {
        this.status = 'detected';
      }
    }

    if (this.isInferring) {
      return null;
    }

    const pauseElapsed = this.lastHandSeenAt > 0 ? now - this.lastHandSeenAt : 0;
    const shouldFinalize =
      this.activeFrames >= MIN_FRAMES_FOR_FINAL &&
      ((!hasHands && pauseElapsed >= PAUSE_FINALIZE_MS) || this.activeFrames >= 120);

    const shouldPartial =
      hasHands &&
      this.activeFrames >= MIN_FRAMES_FOR_FINAL &&
      this.activeFrames % PARTIAL_INTERVAL_FRAMES === 0;

    if (!shouldFinalize && !shouldPartial) {
      if (!hasHands && this.activeFrames === 0) {
        this.status = 'detecting';
      }
      return null;
    }

    this.isInferring = true;
    try {
      const raw = await SignBridgeISLiM.runTranslation(shouldFinalize);
      const text = (raw?.recognizedText || '').trim();
      const conf = Number(raw?.confidence || 0);
      const rawStatus = raw?.status || 'uncertain';

      const result: StructuredISLTranslation = {
        utteranceId: raw?.utteranceId || `islim_${now}`,
        recognizedText: text,
        rawTokenIds: raw?.rawTokenIds,
        alternatives: [],
        confidence: conf,
        status: rawStatus,
        language: 'en',
        requiresConfirmation: Boolean(raw?.requiresConfirmation),
        landmarksChanging: Boolean(raw?.landmarksChanging),
        tensorStats: raw?.tensorStats,
        metrics: {
          preprocessMs: Number(raw?.preprocessMs || 0),
          encoderMs: Number(raw?.encoderMs || 0),
          decoderMs: Number(raw?.decoderMs || 0),
          totalMs: Number(raw?.totalMs || 0),
          frameCount: Number(raw?.frameCount || 0),
          faceActiveFrames: Number(raw?.faceActiveFrames || 0),
          modelFacialInputActive: Boolean(raw?.modelFacialInputActive),
        },
      };

      if (shouldFinalize) {
        this.resetSequence();
        if (rawStatus === 'uncertain' || !text) {
          this.status = 'uncertain';
          this.confidence = conf;
          return result;
        }
        // Repeated-utterance suppression
        if (text === this.lastFinalText && now - this.lastFinalAt < UTTERANCE_COOLDOWN_MS) {
          return null;
        }
        this.lastFinalText = text;
        this.lastFinalAt = now;
        this.finalText = text;
        this.confidence = conf;
        this.status = 'recognized';
        return result;
      }

      if (text && rawStatus === 'partial') {
        this.partialText = text;
        this.confidence = conf;
        this.status = 'detected';
      }
      return result;
    } finally {
      this.isInferring = false;
    }
  }

  isInferenceRunning(): boolean {
    return this.isInferring;
  }

  async runSampleDiagnostic(sampleIndex: number): Promise<StructuredISLTranslation | null> {
    if (Platform.OS !== 'android' || !SignBridgeISLiM?.runSampleDiagnostic) {
      return null;
    }
    const raw = await SignBridgeISLiM.runSampleDiagnostic(sampleIndex);
    return {
      utteranceId: raw?.utteranceId || `sample_${sampleIndex}`,
      recognizedText: (raw?.recognizedText || '').trim(),
      rawTokenIds: raw?.rawTokenIds,
      alternatives: [],
      confidence: Number(raw?.confidence || 0),
      status: raw?.status || 'final',
      language: 'en',
      requiresConfirmation: Boolean(raw?.requiresConfirmation),
      landmarksChanging: Boolean(raw?.landmarksChanging),
      tensorStats: raw?.tensorStats,
      metrics: {
        preprocessMs: Number(raw?.preprocessMs || 0),
        encoderMs: Number(raw?.encoderMs || 0),
        decoderMs: Number(raw?.decoderMs || 0),
        totalMs: Number(raw?.totalMs || 0),
        frameCount: Number(raw?.frameCount || 0),
        faceActiveFrames: Number(raw?.faceActiveFrames || 0),
        modelFacialInputActive: Boolean(raw?.modelFacialInputActive),
      },
    };
  }

  getPartialTranslation(): string {
    return this.partialText;
  }

  getFinalTranslation(): string {
    return this.finalText;
  }

  getConfidence(): number {
    return this.confidence;
  }

  getRecognitionStatus(): RecognitionPipelineStatus {
    return this.status;
  }

  resetSequence(): void {
    this.activeFrames = 0;
    this.lastHandSeenAt = 0;
    this.partialText = '';
    SignBridgeISLiM?.resetSequence?.();
  }

  stop(): void {
    this.active = false;
    this.resetSequence();
    this.status = 'idle';
  }

  release(): void {
    this.stop();
    SignBridgeISLiM?.release?.();
    this.isModelLoaded = false;
  }
}
