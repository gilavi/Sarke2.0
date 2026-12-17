import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { A11yText } from '../primitives/A11yText';
import { useTheme } from '../../lib/theme';
import { StaticStreetMap } from './StaticStreetMap';

/** Static project-hero streets; parent retains its existing map-opening gesture. */
export function DecorativeStreetMap({ latitude, longitude, style }: { latitude: number; longitude: number; style?: StyleProp<ViewStyle> }) {
  const { isDark } = useTheme();
  const [size, setSize] = useState({ width: 0, height: 0 });
  return <View testID="android-safe-map" pointerEvents="none" style={[{ overflow: 'hidden' }, style]}
    onLayout={e => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
    <StaticStreetMap latitude={latitude} longitude={longitude} {...size} anchorX={0.5} anchorY={0.5} />
    <View style={[StyleSheet.absoluteFill, { backgroundColor: isDark ? '#111214' : '#fafaf7', opacity: isDark ? 0.52 : 0.25 }]} />
    <A11yText style={{ position: 'absolute', top: Math.min(80, size.height * 0.36), alignSelf: 'center', fontSize: 9, lineHeight: 12, color: isDark ? '#e4e6e1' : '#50564d', backgroundColor: isDark ? '#17181ae6' : '#fafaf7e6', paddingHorizontal: 3 }}>© OpenStreetMap contributors</A11yText>
  </View>;
}
