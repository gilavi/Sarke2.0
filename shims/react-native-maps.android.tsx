// All Android Maps imports resolve here. Never construct Google native MapView.
import { Children, forwardRef, isValidElement, useMemo, useRef, useImperativeHandle } from 'react';
import type NativeMapView from 'react-native-maps';
import type { MapViewProps, MapMarkerProps } from 'react-native-maps';
import { useTheme } from '../lib/theme';
import { OpenStreetMapView, type MapHandle } from '../components/maps/OpenStreetMapView';
import { DecorativeStreetMap } from '../components/maps/DecorativeStreetMap';
import { zoomForDelta, type MapMessage } from '../components/maps/mapProtocol';

export type { Region } from 'react-native-maps';
export const PROVIDER_DEFAULT = undefined;
export const PROVIDER_GOOGLE = 'google';
/** Marker data is rendered by the OSM document; custom native children never mount. */
export function Marker(_props: MapMarkerProps) { return null; }

/** Safe Android map adapter with interactive OSM and lightweight decorative cards. */
export default forwardRef<NativeMapView, MapViewProps>(function AndroidMap(props, ref) {
  const { theme } = useTheme();
  const map = useRef<MapHandle>(null);
  const decorative = props.pointerEvents === 'none' || props.scrollEnabled === false;
  const region = props.region ?? props.initialRegion ?? { latitude: 41.7151, longitude: 44.8271, longitudeDelta: 0.08 };
  const markers = Children.toArray(props.children).filter(child => isValidElement<MapMarkerProps>(child) && child.type === Marker)
    .map(child => child as React.ReactElement<MapMarkerProps>);
  const model = useMemo(() => ({
    center: { latitude: region.latitude, longitude: region.longitude },
    zoom: zoomForDelta(region.longitudeDelta),
    markers: markers.map((child, index) => ({
      id: String(index), latitude: child.props.coordinate.latitude, longitude: child.props.coordinate.longitude,
      draggable: !!child.props.draggable, color: typeof child.props.pinColor === 'string' ? child.props.pinColor : theme.colors.accent,
    })),
  }), [region.latitude, region.longitude, region.longitudeDelta, props.children, theme.colors.accent]);
  useImperativeHandle(ref, () => ({ animateToRegion: next => map.current?.animateToRegion(next) }) as NativeMapView, []);
  const event = (message: MapMessage) => {
    if (message.type === 'ready') { props.onMapReady?.({} as never); return; }
    const coordinate = { latitude: message.latitude, longitude: message.longitude };
    if (message.type === 'press') { props.onPress?.({ nativeEvent: { coordinate } } as never); return; }
    const marker = markers[Number(message.id)];
    if (!marker || String(Number(message.id)) !== message.id) return;
    if (message.type === 'drag' && marker.props.draggable) marker.props.onDragEnd?.({ nativeEvent: { coordinate } } as never);
    if (message.type === 'marker') marker.props.onPress?.({ nativeEvent: { coordinate, action: 'marker-press', id: message.id } } as never);
  };
  // Noninteractive surfaces use visible-only cached image tiles, never WebViews.
  if (decorative) return <DecorativeStreetMap latitude={region.latitude} longitude={region.longitude} style={props.style} />;
  return <OpenStreetMapView ref={map} model={model} onEvent={event} style={props.style} />;
});
