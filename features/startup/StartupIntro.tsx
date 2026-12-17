import { useMemo } from 'react';
import { Animated, StyleSheet, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { HubbleMark } from '../../components/HubbleMark';
import { useAccessibilitySettings } from '../../lib/accessibility';
import { PARTICLE_TARGETS } from './particleTargets';
import { useIntroAnimation } from './useIntroAnimation';

const ORANGE = '#E2622F';
const MARK_SIZE = 100;

/** Offline particle-to-logo launch, using the canonical Hubble vector. */
export function StartupIntro({ onDone }: { onDone: () => void }) {
  const { width, height } = useWindowDimensions();
  const { reduceMotion, screenReaderEnabled } = useAccessibilitySettings();
  const still = reduceMotion || screenReaderEnabled;
  const progress = useIntroAnimation(still, onDone);
  const particles = useMemo(() => PARTICLE_TARGETS.map(([x, y], i) => {
    const startX = (((i * 47 + 13) % 101) / 100 - .5) * width * .94;
    const startY = (((i * 61 + 7) % 103) / 102 - .5) * height * .86;
    const size = 1.4 + (i % 4) * .55;
    const convergeAt = .55 + (i % 7) * .012;
    return {
      width: size, height: size, borderRadius: size,
      backgroundColor: i % 3 === 0 ? '#F4AB70' : ORANGE,
      opacity: progress.interpolate({ inputRange: [0, .1, .52, .69, 1], outputRange: [0, .8, 1, 0, 0] }),
      transform: [
        { translateX: progress.interpolate({ inputRange: [0, .15, .34, convergeAt, 1],
          outputRange: [startX, startX * .96, startX * .65 + 12, x * MARK_SIZE, x * MARK_SIZE] }) },
        { translateY: progress.interpolate({ inputRange: [0, .15, .34, convergeAt, 1],
          outputRange: [startY, startY * .96, startY * .65 - 15, y * MARK_SIZE, y * MARK_SIZE] }) },
      ],
    };
  }), [progress, width, height]);
  const reveal = progress.interpolate({ inputRange: [0, .51, .7, 1], outputRange: [0, 0, 1, 1] });
  const scale = progress.interpolate({ inputRange: [0, .51, .72, .82, 1], outputRange: [.94, .94, 1.04, 1, 1] });
  return (
    <Animated.View testID="startup-intro" style={[styles.overlay, {
      opacity: still ? 1 : progress.interpolate({ inputRange: [0, .88, 1], outputRange: [1, 1, 0] }),
    }]} accessible accessibilityRole="image" accessibilityLabel="Hubble — იტვირთება">
      <StatusBar style="light" />
      <View style={styles.center} importantForAccessibility="no-hide-descendants">
        {!still && particles.map((style, i) => <Animated.View key={i} style={[styles.particle, style]} />)}
        <Animated.View style={[styles.logo, { opacity: still ? 1 : reveal, transform: [{ scale: still ? 1 : scale }] }]}>
          <View style={styles.glow} />
          <View style={styles.badge}><HubbleMark size={MARK_SIZE} color={ORANGE} /></View>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, zIndex: 999, backgroundColor: '#080808', alignItems: 'center', justifyContent: 'center' },
  center: { width: 0, height: 0, alignItems: 'center', justifyContent: 'center' },
  particle: { position: 'absolute' },
  logo: { position: 'absolute', width: 132, height: 132, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: 158, height: 158, borderRadius: 79, backgroundColor: 'rgba(226,98,47,0.035)' },
  badge: { width: 130, height: 130, borderRadius: 32, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#12100D', borderWidth: 1, borderColor: 'rgba(226,98,47,0.13)' },
});
