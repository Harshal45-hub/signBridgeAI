import React from 'react';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

interface SignBridgeLogoProps {
  size?: number;
}

export const SignBridgeLogo: React.FC<SignBridgeLogoProps> = ({ size = 112 }) => (
  <Svg width={size} height={size} viewBox="0 0 120 120" fill="none">
    <Defs>
      <LinearGradient id="leftHandGrad" x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0%" stopColor="#7B52FF" />
        <Stop offset="100%" stopColor="#4628B8" />
      </LinearGradient>
      <LinearGradient id="rightHandGrad" x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0%" stopColor="#3B82F6" />
        <Stop offset="100%" stopColor="#1D4ED8" />
      </LinearGradient>
      <LinearGradient id="arcGrad" x1="0" y1="0" x2="1" y2="0">
        <Stop offset="0%" stopColor="#7C3AED" />
        <Stop offset="100%" stopColor="#38BDF8" />
      </LinearGradient>
    </Defs>
    {/* Connecting bridge arc */}
    <Path
      d="M28 42C38 22 82 22 92 42"
      stroke="url(#arcGrad)"
      strokeWidth="6"
      strokeLinecap="round"
    />
    {/* Left hand */}
    <Path
      d="M16 58l14-14 26 14-8 24-22-8-10-16z"
      fill="url(#leftHandGrad)"
    />
    {/* Right hand */}
    <Path
      d="M104 58L90 44 64 58l8 24 22-8 10-16z"
      fill="url(#rightHandGrad)"
    />
    {/* Interlocked fingers */}
    <Path
      d="M44 65h32M48 73h24M52 81h16"
      stroke="#FFFFFF"
      strokeWidth="4"
      strokeLinecap="round"
    />
  </Svg>
);
