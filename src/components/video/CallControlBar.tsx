import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { radii, spacing } from '../../theme';
import { AppIcon } from '../common/AppIcon';

interface CallControlBarProps {
  isCameraOn: boolean;
  isMicOn: boolean;
  isFullscreen?: boolean;
  onToggleCamera: () => void;
  onToggleMic: () => void;
  onSwitchCamera?: () => void;
  onToggleFullscreen?: () => void;
}

export const CallControlBar: React.FC<CallControlBarProps> = ({
  isCameraOn,
  isMicOn,
  onToggleCamera,
  onToggleMic,
  onSwitchCamera,
  onToggleFullscreen,
}) => {
  return (
    <View style={styles.container}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={isCameraOn ? 'Turn camera off' : 'Turn camera on'}
        onPress={onToggleCamera}
        style={[styles.btn, !isCameraOn && styles.btnOff]}
      >
        <AppIcon
          name={isCameraOn ? 'video' : 'videoOff'}
          size={22}
          color="#FFFFFF"
        />
      </TouchableOpacity>

      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={isMicOn ? 'Mute microphone' : 'Unmute microphone'}
        onPress={onToggleMic}
        style={[styles.btn, !isMicOn && styles.btnOff]}
      >
        <AppIcon
          name={isMicOn ? 'mic' : 'micOff'}
          size={22}
          color="#FFFFFF"
        />
      </TouchableOpacity>

      {onToggleFullscreen ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Toggle fullscreen"
          onPress={onToggleFullscreen}
          style={styles.btn}
        >
          <AppIcon name="expand" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      ) : null}

      {onSwitchCamera ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Switch camera"
          onPress={onSwitchCamera}
          style={styles.btn}
        >
          <AppIcon name="switchCamera" size={22} color="#FFFFFF" />
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: 'rgba(18, 14, 36, 0.88)',
    borderRadius: radii.xl,
  },
  btn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnOff: {
    backgroundColor: 'rgba(220, 38, 38, 0.72)',
  },
});
