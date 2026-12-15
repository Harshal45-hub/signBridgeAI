import { NativeEventEmitter, NativeModules, Platform } from 'react-native';
import { SupportedLanguage, TtsVoiceOption } from '../../types';

const { SignBridgeSpeech } = NativeModules;
const speechEmitter = SignBridgeSpeech ? new NativeEventEmitter(SignBridgeSpeech) : null;

export interface SttResultEvent {
  text: string;
  isFinal: boolean;
}

export interface SttStateEvent {
  state: 'idle' | 'listening' | 'processing' | 'error';
  error?: string;
}

export interface TtsStateEvent {
  state: 'speaking' | 'done' | 'error';
  utteranceId: string;
}

export function mapLanguageToTag(language: SupportedLanguage): string {
  switch (language) {
    case 'Hindi':
      return 'hi-IN';
    case 'English (US)':
      return 'en-US';
    case 'English (India)':
    default:
      return 'en-IN';
  }
}

function mapVoiceToPitch(voice: TtsVoiceOption): number {
  switch (voice) {
    case 'Male Voice':
      return 0.85;
    case 'Female Voice':
      return 1.12;
    case 'System Default':
    default:
      return 1.0;
  }
}

class SpeechService {
  private lastSpokenUtteranceId = '';
  private lastSpokenText = '';
  private lastSpokenAt = 0;

  async initTts(): Promise<boolean> {
    if (Platform.OS !== 'android' || !SignBridgeSpeech) {
      return false;
    }
    return SignBridgeSpeech.initTts();
  }

  async speakWithCooldown(
    text: string,
    utteranceId: string,
    options: { rate: number; language: SupportedLanguage; voice: TtsVoiceOption },
  ): Promise<boolean> {
    if (Platform.OS !== 'android' || !SignBridgeSpeech) {
      return false;
    }
    const clean = text.trim();
    if (!clean) {
      return false;
    }

    const now = Date.now();
    if (
      utteranceId === this.lastSpokenUtteranceId ||
      (clean === this.lastSpokenText && now - this.lastSpokenAt < 3500)
    ) {
      return false;
    }

    this.lastSpokenUtteranceId = utteranceId;
    this.lastSpokenText = clean;
    this.lastSpokenAt = now;

    return SignBridgeSpeech.speak(
      clean,
      utteranceId,
      options.rate,
      mapLanguageToTag(options.language),
      mapVoiceToPitch(options.voice),
    );
  }

  async stopSpeaking(): Promise<void> {
    if (Platform.OS === 'android' && SignBridgeSpeech) {
      await SignBridgeSpeech.stopSpeaking();
    }
  }

  async isSpeechRecognitionAvailable(): Promise<boolean> {
    if (Platform.OS !== 'android' || !SignBridgeSpeech) {
      return false;
    }
    return SignBridgeSpeech.isSpeechRecognitionAvailable();
  }

  async startListening(language: SupportedLanguage): Promise<boolean> {
    if (Platform.OS !== 'android' || !SignBridgeSpeech) {
      throw new Error('SpeechRecognizer is only available on Android.');
    }
    return SignBridgeSpeech.startListening(mapLanguageToTag(language));
  }

  async stopListening(): Promise<void> {
    if (Platform.OS === 'android' && SignBridgeSpeech) {
      await SignBridgeSpeech.stopListening();
    }
  }

  onSttResult(cb: (event: SttResultEvent) => void): () => void {
    if (!speechEmitter) return () => {};
    const sub = speechEmitter.addListener('SignBridgeSttResult', event =>
      cb(event as SttResultEvent),
    );
    return () => sub.remove();
  }

  onSttState(cb: (event: SttStateEvent) => void): () => void {
    if (!speechEmitter) return () => {};
    const sub = speechEmitter.addListener('SignBridgeSttState', event =>
      cb(event as SttStateEvent),
    );
    return () => sub.remove();
  }

  onTtsState(cb: (event: TtsStateEvent) => void): () => void {
    if (!speechEmitter) return () => {};
    const sub = speechEmitter.addListener('SignBridgeTtsState', event =>
      cb(event as TtsStateEvent),
    );
    return () => sub.remove();
  }
}

export const speechService = new SpeechService();
