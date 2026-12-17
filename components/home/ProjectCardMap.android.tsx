import { memo, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { A11yText } from '../primitives/A11yText';
import { useTheme } from '../../lib/theme';
import { useAccessibilitySettings } from '../../lib/accessibility';
import { StaticStreetMap } from '../maps/StaticStreetMap';

type Props = { projectId: string; latitude: number; longitude: number; width: number; height: number; stretchMask?: boolean; marker?: 'dot' | 'pin' };

/** Android company-card map: actual streets, soft surface fade and a location pin. */
export const ProjectCardMap = memo(function ProjectCardMap({ projectId, latitude, longitude, width, height }: Props) {
  const { isDark } = useTheme();
  const { reduceMotion } = useAccessibilitySettings();
  const [size, setSize] = useState({ width, height });
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!reduceMotion) pulse.value = withRepeat(withTiming(1.25, { duration: 1600, easing: Easing.inOut(Easing.ease) }), -1, true);
    return () => { cancelAnimation(pulse); pulse.value = 1; };
  }, [reduceMotion, pulse]);
  const halo = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}
    onLayout={event => { const { width: w, height: h } = event.nativeEvent.layout; if (w > 0 && h > 0) setSize({ width: w, height: h }); }}>
    <StaticStreetMap latitude={latitude} longitude={longitude} width={size.width} height={size.height} />
    <View style={[StyleSheet.absoluteFill, { backgroundColor: isDark ? '#111214' : '#fafaf7', opacity: isDark ? 0.52 : 0.28 }]} />
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs><LinearGradient id={`streetFade-${projectId}`} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={isDark ? '#17181a' : '#fafaf7'} stopOpacity={0} />
        <Stop offset="0.38" stopColor={isDark ? '#17181a' : '#fafaf7'} stopOpacity={0.05} />
        <Stop offset="1" stopColor={isDark ? '#17181a' : '#fafaf7'} stopOpacity={0.94} />
      </LinearGradient></Defs>
      <Rect width="100%" height="100%" fill={`url(#streetFade-${projectId})`} />
    </Svg>
    <View style={{ position: 'absolute', left: size.width * 0.6 - 15, top: size.height * 0.34 - 39 }}>
      <Animated.View style={[{ position: 'absolute', width: 38, height: 38, borderRadius: 19, left: -4, top: 20, backgroundColor: '#e2622f', opacity: 0.18 }, halo]} />
      <Svg width={30} height={42} viewBox="0 0 32 44">
        <Path d="M16 42C12 37 2 25 2 16a14 14 0 0 1 28 0c0 9-10 21-14 26Z" fill="#e2622f" stroke="#fff" strokeWidth={2.5} />
        <Circle cx={16} cy={16} r={5} fill="#fff" />
      </Svg>
    </View>
    <A11yText style={{ position: 'absolute', top: 2, alignSelf: 'center', fontSize: 8, lineHeight: 11, color: isDark ? '#e4e6e1' : '#50564d', backgroundColor: isDark ? '#17181ae6' : '#fafaf7e6', paddingHorizontal: 3 }}>
      © OpenStreetMap contributors
    </A11yText>
  </View>;
});
