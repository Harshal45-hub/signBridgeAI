export type CallMode = 'sign-to-speech' | 'speech-to-text';

export type RecognitionPipelineStatus =
  | 'idle'
  | 'detecting'
  | 'detected'
  | 'recognized'
  | 'speaking'
  | 'uncertain'
  | 'unavailable';

export interface RecognitionPrediction {
  label: string;
  confidence: number;
  timestamp: number;
  utteranceId: string;
}

export interface CaptionEntry {
  id: string;
  speaker: 'remote' | 'local';
  text: string;
  timestamp: number;
  isFinal: boolean;
}

export interface CallHistoryEntry {
  id: string;
  participantName: string;
  mode: CallMode;
  startedAt: string;
  durationSeconds: number;
  status: 'completed' | 'missed' | 'ended';
  lastPhrase?: string;
}

export type SupportedLanguage = 'English (India)' | 'Hindi' | 'English (US)';
export type TtsVoiceOption = 'Female Voice' | 'Male Voice' | 'System Default';

export interface AppSettings {
  userName: string;
  language: SupportedLanguage;
  ttsVoice: TtsVoiceOption;
  speechSpeed: number; // 0.5 to 2.0
  enableCaptions: boolean;
  enableSignRecognition: boolean;
  highContrastMode: boolean;
  onDeviceProcessingOnly: boolean;
  hasCompletedOnboarding: boolean;
  signallingServerUrl: string;
}

export type RootStackParamList = {
  Splash: undefined;
  Onboarding: undefined;
  MainTabs: undefined;
  SignToSpeechCall: { roomId?: string; participantName?: string } | undefined;
  SpeechToTextCall: { roomId?: string; participantName?: string } | undefined;
  RecognitionDemo: undefined;
  About: undefined;
};

export type MainTabParamList = {
  Home: undefined;
  History: undefined;
  Settings: undefined;
};
