import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { StyleProp, ViewStyle } from 'react-native';
import { A11yText } from '../primitives/A11yText';
import { Button } from '../primitives/Button';
import { mapDocument } from './mapDocument';
import { parseMapMessage, scriptJson, zoomForDelta, type MapMessage, type MapModel } from './mapProtocol';

export type MapHandle = { animateToRegion: (region: MapModel['center'] & { longitudeDelta?: number }) => void };
type Props = { model: MapModel; onEvent: (message: MapMessage) => void; style?: StyleProp<ViewStyle> };
const BASE = 'https://hubble.ge/';

/** Interactive map using the WebView already present in Android runtime 1.2.2. */
export const OpenStreetMapView = forwardRef<MapHandle, Props>(function OpenStreetMapView({ model, onEvent, style }, ref) {
  const web = useRef<WebView>(null);
  const ready = useRef(false);
  const latest = useRef(model);
  latest.current = model;
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const source = useMemo(() => ({ html: mapDocument(), baseUrl: BASE }), []);
  const update = useCallback(() => {
    if (ready.current) web.current?.injectJavaScript(`window.hubbleMapUpdate(${scriptJson(latest.current)});true;`);
  }, []);
  useEffect(update, [model, update]);
  useImperativeHandle(ref, () => ({ animateToRegion: region => {
    if (ready.current) web.current?.injectJavaScript(`window.hubbleMapCenter(${scriptJson({ ...region, zoom: zoomForDelta(region.longitudeDelta) })});true;`);
  } }), []);
  const fail = () => { ready.current = false; setFailed(true); };
  if (failed) return <View style={[style, styles.failure]}>
    <A11yText style={styles.label}>რუკა ვერ ჩაიტვირთა</A11yText>
    <Button size="sm" variant="secondary" title="თავიდან ცდა" onPress={() => { setFailed(false); setAttempt(x => x + 1); }} />
  </View>;
  return <View style={style} testID="android-openstreetmap">
    <WebView key={attempt} ref={web} source={source} style={styles.web}
      userAgent="HubbleAndroid/1.2 (+https://hubble.ge)" originWhitelist={['*']}
      javaScriptEnabled cacheEnabled cacheMode="LOAD_DEFAULT" domStorageEnabled={false}
      geolocationEnabled={false} allowFileAccess={false} mixedContentMode="never"
      setSupportMultipleWindows={false} nestedScrollEnabled
      onError={fail} onRenderProcessGone={fail}
      onMessage={event => {
        const message = parseMapMessage(event.nativeEvent.data);
        if (!message) return;
        if (message.type === 'ready') { ready.current = true; update(); }
        onEvent(message);
      }}
      onShouldStartLoadWithRequest={request => {
        if (request.url === 'about:blank' || request.url === BASE) return true;
        if (request.url === 'https://www.openstreetmap.org/copyright') void Linking.openURL(request.url).catch(() => {});
        return false;
      }} />
  </View>;
});
const styles = StyleSheet.create({
  web: { flex: 1, backgroundColor: '#f1f1ee' },
  failure: { justifyContent: 'center', alignItems: 'center', gap: 12, padding: 16 },
  label: { color: '#17181a', backgroundColor: '#ffffff', padding: 8 },
});
