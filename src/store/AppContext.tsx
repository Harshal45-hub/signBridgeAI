import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SIGNALLING_SERVER_URL } from '@env';
import {
  AppSettings,
  CallHistoryEntry,
} from '../types';
import { ColorPalette, highContrastColors, standardColors } from '../theme';

const SETTINGS_STORAGE_KEY = '@signbridge/settings_v1';
const HISTORY_STORAGE_KEY = '@signbridge/call_history_v1';

const defaultSettings: AppSettings = {
  userName: 'User',
  language: 'English (India)',
  ttsVoice: 'Female Voice',
  speechSpeed: 1.0,
  enableCaptions: true,
  enableSignRecognition: true,
  highContrastMode: false,
  onDeviceProcessingOnly: true,
  hasCompletedOnboarding: false,
  signallingServerUrl: SIGNALLING_SERVER_URL || 'http://localhost:3001',
};

interface AppContextValue {
  settings: AppSettings;
  colors: ColorPalette;
  callHistory: CallHistoryEntry[];
  isHydrated: boolean;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  addCallHistory: (entry: CallHistoryEntry) => Promise<void>;
  clearCallHistory: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);
  const [callHistory, setCallHistory] = useState<CallHistoryEntry[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    let mounted = true;
    const hydrate = async () => {
      try {
        const [rawSettings, rawHistory] = await Promise.all([
          AsyncStorage.getItem(SETTINGS_STORAGE_KEY),
          AsyncStorage.getItem(HISTORY_STORAGE_KEY),
        ]);
        if (!mounted) {
          return;
        }
        if (rawSettings) {
          setSettings({ ...defaultSettings, ...JSON.parse(rawSettings) });
        }
        if (rawHistory) {
          const parsed = JSON.parse(rawHistory);
          if (Array.isArray(parsed)) {
            setCallHistory(parsed);
          }
        }
      } catch {
        // Fall back to defaults cleanly if local storage cannot be read
      } finally {
        if (mounted) {
          setIsHydrated(true);
        }
      }
    };
    hydrate();
    return () => {
      mounted = false;
    };
  }, []);

  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    setSettings(prev => {
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const addCallHistory = useCallback(async (entry: CallHistoryEntry) => {
    setCallHistory(prev => {
      const next = [entry, ...prev].slice(0, 50);
      AsyncStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const clearCallHistory = useCallback(async () => {
    setCallHistory([]);
    await AsyncStorage.removeItem(HISTORY_STORAGE_KEY).catch(() => {});
  }, []);

  const colors = useMemo(
    () => (settings.highContrastMode ? highContrastColors : standardColors),
    [settings.highContrastMode],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      settings,
      colors,
      callHistory,
      isHydrated,
      updateSettings,
      addCallHistory,
      clearCallHistory,
    }),
    [settings, colors, callHistory, isHydrated, updateSettings, addCallHistory, clearCallHistory],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useApp = (): AppContextValue => {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
};
