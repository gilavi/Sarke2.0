import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { cardTiles } from './tileLayout';
import { useMapCardVisibility } from './useMapCardVisibility';

type Props = { latitude: number; longitude: number; width: number; height: number; anchorX?: number; anchorY?: number };
const headers = { 'User-Agent': 'HubbleAndroid/1.2 (+https://hubble.ge)', 'X-Requested-With': 'ge.sarke2.app' };

/** Lightweight native images, never WebViews; caller must keep OSM attribution visible. */
export function StaticStreetMap({ latitude, longitude, width, height, anchorX = 0.6, anchorY = 0.34 }: Props) {
  const { ref, visible } = useMapCardVisibility();
  const tiles = useMemo(() => cardTiles(latitude, longitude, width, height, anchorX, anchorY), [latitude, longitude, width, height, anchorX, anchorY]);
  return <View ref={ref} collapsable={false} pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#e9ede5', overflow: 'hidden' }]}>
    {visible && tiles.map(tile => <Image key={tile.key}
      source={{ uri: tile.uri, headers, cacheKey: `osm-standard-${tile.key}` }}
      cachePolicy="disk" transition={0} contentFit="fill" recyclingKey={tile.key}
      style={{ position: 'absolute', left: tile.left, top: tile.top, width: tile.size, height: tile.size }} />)}
  </View>;
}
