import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { createRef } from 'react';
const web = vi.hoisted(() => ({ props: null as any, inject: vi.fn() }));
vi.mock('react-native-webview', async () => {
  const React = await import('react');
  return { WebView: React.forwardRef((props: any, ref: any) => {
    web.props = props;
    React.useImperativeHandle(ref, () => ({ injectJavaScript: web.inject }));
    return <div data-testid="webview" />;
  }) };
});
vi.mock('../../components/primitives/Button', () => ({ Button: ({ title, onPress }: any) => <button onClick={onPress}>{title}</button> }));
vi.mock('../../components/primitives/A11yText', () => ({ A11yText: ({ children }: any) => <span>{children}</span> }));
import { OpenStreetMapView, type MapHandle } from '../../components/maps/OpenStreetMapView';
const model = { center: { latitude: 41.7, longitude: 44.8 }, zoom: 13, markers: [] };
afterEach(() => { cleanup(); vi.clearAllMocks(); });
it('waits for readiness, updates coordinates without reloading and supports centering', () => {
  const ref = createRef<MapHandle>();
  const event = vi.fn();
  const view = render(<OpenStreetMapView ref={ref} model={model} onEvent={event} />);
  expect(web.inject).not.toHaveBeenCalled();
  const source = web.props.source;
  act(() => web.props.onMessage({ nativeEvent: { data: '{"type":"ready"}' } }));
  expect(web.inject).toHaveBeenCalledWith(expect.stringContaining('41.7'));
  view.rerender(<OpenStreetMapView ref={ref} model={{ ...model, center: { latitude: 42, longitude: 45 } }} onEvent={event} />);
  expect(web.props.source).toBe(source);
  expect(web.inject).toHaveBeenLastCalledWith(expect.stringContaining('"latitude":42'));
  act(() => ref.current?.animateToRegion({ latitude: 43, longitude: 46 }));
  expect(web.inject).toHaveBeenLastCalledWith(expect.stringContaining('hubbleMapCenter'));
  act(() => web.props.onMessage({ nativeEvent: { data: '{"type":"press","latitude":999,"longitude":2}' } }));
  expect(event).toHaveBeenCalledTimes(1);
});
it('blocks unrelated document navigation and recovers from renderer loss', () => {
  render(<OpenStreetMapView model={model} onEvent={vi.fn()} />);
  expect(web.props.onShouldStartLoadWithRequest({ url: 'https://evil.example/' })).toBe(false);
  expect(web.props.onShouldStartLoadWithRequest({ url: 'https://hubble.ge/' })).toBe(true);
  act(() => web.props.onRenderProcessGone());
  expect(screen.queryByTestId('webview')).toBeNull();
  act(() => screen.getByRole('button').click());
  expect(screen.getByTestId('webview')).toBeTruthy();
});
