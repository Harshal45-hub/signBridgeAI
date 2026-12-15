import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

interface SpeakingWaveformProps {
  active: boolean;
  color?: string;
}

const BAR_WEIGHTS = [0.4, 0.75, 1, 0.65, 0.9, 0.55, 0.85, 0.45, 0.7];

export const SpeakingWaveform: React.FC<SpeakingWaveformProps> = ({
  active,
  color = '#A78BFA',
}) => {
  const anims = useRef(BAR_WEIGHTS.map(() => new Animated.Value(0.3))).current;

  useEffect(() => {
    if (!active) {
      anims.forEach(a => a.setValue(0.25));
      return;
    }

    const loops = anims.map((anim, idx) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(anim, {
            toValue: BAR_WEIGHTS[idx],
            duration: 240 + idx * 45,
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: 0.25,
            duration: 240 + idx * 45,
            useNativeDriver: true,
          }),
        ]),
      ),
    );
    loops.forEach(l => l.start());
    return () => {
      loops.forEach(l => l.stop());
    };
  }, [active, anims]);

  return (
    <View style={styles.row}>
      {anims.map((anim, index) => (
        <Animated.View
          key={index}
          style={[
            styles.bar,
            {
              backgroundColor: color,
              transform: [{ scaleY: anim }],
            },
          ]}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 28,
    gap: 5,
  },
  bar: {
    width: 4,
    height: 24,
    borderRadius: 2,
  },
});
