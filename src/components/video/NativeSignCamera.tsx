import React, { useEffect } from 'react';
import {
  DeviceEventEmitter,
  Platform,
  requireNativeComponent,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { LandmarkFrame } from '../../services/recognition/ISLRecognitionEngine';

interface NativeSignCameraProps {
  isActive: boolean;
  isFrontCamera: boolean;
  extractLandmarks: boolean;
  style?: ViewStyle;
}

const NativeSignCameraView =
  Platform.OS === 'android'
    ? requireNativeComponent<NativeSignCameraProps>('SignCameraView')
    : null;

const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

// Upper-body pose skeleton indices in MediaPipe Pose (33 pts)
const POSE_CONNECTIONS: Array<[number, number]> = [
  [11, 12], // shoulders
  [11, 13], // left arm
  [12, 14], // right arm
  [11, 23], // left torso
  [12, 24], // right torso
  [23, 24], // hips
];

export const useSignCameraLandmarks = (
  enabled: boolean,
  onLandmarks: (frame: LandmarkFrame) => void,
  onError?: (message: string) => void,
) => {
  useEffect(() => {
    if (!enabled) return;
    const lmSub = DeviceEventEmitter.addListener('SignBridgeLandmarks', onLandmarks);
    const errSub = DeviceEventEmitter.addListener('SignBridgeCameraError', evt => {
      onError?.(evt?.message || 'Camera error');
    });
    return () => {
      lmSub.remove();
      errSub.remove();
    };
  }, [enabled, onLandmarks, onError]);
};

interface SignCameraPreviewProps {
  isActive: boolean;
  isFrontCamera: boolean;
  extractLandmarks: boolean;
  landmarks?: LandmarkFrame | null;
  debugMode?: boolean;
  style?: ViewStyle;
}

export const SignCameraPreview: React.FC<SignCameraPreviewProps> = ({
  isActive,
  isFrontCamera,
  extractLandmarks,
  landmarks,
  debugMode = false,
  style,
}) => {
  return (
    <View style={[styles.container, style]}>
      {NativeSignCameraView && isActive ? (
        <NativeSignCameraView
          isActive={isActive}
          isFrontCamera={isFrontCamera}
          extractLandmarks={extractLandmarks}
          style={StyleSheet.absoluteFill}
        />
      ) : null}

      {landmarks && landmarks.ready ? (
        <Svg
          viewBox="0 0 1 1"
          preserveAspectRatio="none"
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        >
          {/* Pose connections (debug mode) */}
          {debugMode && landmarks.pose && landmarks.pose.length >= 25
            ? POSE_CONNECTIONS.map(([a, b], idx) => {
                const p1 = landmarks.pose[a];
                const p2 = landmarks.pose[b];
                if (!p1 || !p2) return null;
                return (
                  <Line
                    key={`pose_${idx}`}
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke="#38BDF8"
                    strokeWidth="0.005"
                  />
                );
              })
            : null}

          {/* Left hand = Green, Right hand = Blue */}
          {landmarks.hands.map((hand, hIdx) => {
            const side = landmarks.handedness?.[hIdx] || 'Left';
            const isRight = side.toLowerCase() === 'right';
            const lineColor = debugMode
              ? isRight
                ? '#3B82F6'
                : '#22C55E'
              : '#10B981';
            const dotColor = debugMode
              ? isRight
                ? '#93C5FD'
                : '#86EFAC'
              : '#A7F3D0';

            return (
              <React.Fragment key={`hand_${hIdx}`}>
                {HAND_CONNECTIONS.map(([a, b], cIdx) => {
                  const p1 = hand[a];
                  const p2 = hand[b];
                  if (!p1 || !p2) return null;
                  return (
                    <Line
                      key={cIdx}
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke={lineColor}
                      strokeWidth="0.006"
                    />
                  );
                })}
                {hand.map((pt, pIdx) => (
                  <Circle
                    key={pIdx}
                    cx={pt.x}
                    cy={pt.y}
                    r="0.009"
                    fill={dotColor}
                  />
                ))}
              </React.Fragment>
            );
          })}

          {/* Face landmarks in debug mode: yellow/gold with distinct eyebrow/eye/mouth colors */}
          {debugMode && landmarks.faceEyebrows
            ? landmarks.faceEyebrows.map((pt, i) => (
                <Circle key={`brow_${i}`} cx={pt.x} cy={pt.y} r="0.006" fill="#F97316" />
              ))
            : null}

          {debugMode && landmarks.faceEyes
            ? landmarks.faceEyes.map((pt, i) => (
                <Circle key={`eye_${i}`} cx={pt.x} cy={pt.y} r="0.0055" fill="#FEF08A" />
              ))
            : null}

          {debugMode && landmarks.faceLips
            ? landmarks.faceLips.map((pt, i) => (
                <Circle key={`lip_${i}`} cx={pt.x} cy={pt.y} r="0.006" fill="#FACC15" />
              ))
            : null}
        </Svg>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#120E24',
  },
});
