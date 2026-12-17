import { createRef, type ReactNode } from 'react';
import { cleanup, render as renderUI, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ i18n: { language: 'ka' } }) }));
// Reanimated's inert DOM test shim does not flatten native Button style arrays.
vi.mock('../../components/primitives/Button', () => ({ Button: ({ title, onPress }: any) => <button onClick={onPress}>{title}</button> }));
const bridge = vi.hoisted(() => ({ props: null as any }));
vi.mock('../../components/maps/DecorativeStreetMap', () => ({ DecorativeStreetMap: () => <div data-testid="android-safe-map" /> }));
vi.mock('../../components/maps/OpenStreetMapView', () => ({ OpenStreetMapView: (props: any) => { bridge.props = props; return <div data-testid="osm" />; } }));
import AndroidMapFallback, { Marker } from '../../shims/react-native-maps.android';
import { ThemeContext } from '../../lib/ThemeContext';
import { lightTheme } from '../../lib/theme';
const render = (node: ReactNode) => renderUI(<ThemeContext.Provider value={{ theme: lightTheme, isDark: false, mode: 'light', setMode: vi.fn() }}>{node}</ThemeContext.Provider>);

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const region = { latitude: 41.71, longitude: 44.82, latitudeDelta: 0.1, longitudeDelta: 0.1 };

describe('Android map crash containment', () => {
  it('never renders map children or attaches a native ref in a decorative card', () => {
    const ref = createRef<any>();
    const NativeChild = () => { throw new Error('Native map must not mount'); };
    render(<AndroidMapFallback ref={ref} pointerEvents="none" region={region}><NativeChild /></AndroidMapFallback>);
    expect(typeof ref.current.animateToRegion).toBe('function');
    expect(screen.getByTestId('android-safe-map')).toBeTruthy();
    expect(screen.queryByTestId('osm')).toBeNull();
  });
  it('shows an embedded map at the saved coordinates and forwards map taps', () => {
    const press = vi.fn();
    render(<AndroidMapFallback region={region} onPress={press} />);
    expect(bridge.props.model.center).toEqual({ latitude: 41.71, longitude: 44.82 });
    bridge.props.onEvent({ type: 'press', latitude: 41.72, longitude: 44.83 });
    expect(press).toHaveBeenCalledWith({ nativeEvent: { coordinate: { latitude: 41.72, longitude: 44.83 } } });
  });
  it('preserves project-marker selection without native children', () => {
    const select = vi.fn();
    render(<AndroidMapFallback><Marker coordinate={region} onPress={select} /></AndroidMapFallback>);
    bridge.props.onEvent({ type: 'marker', id: '0', ...region });
    expect(select).toHaveBeenCalledOnce();
    bridge.props.onEvent({ type: 'marker', id: '-1', ...region });
    expect(select).toHaveBeenCalledOnce();
  });
  it('only forwards drag events for draggable pins', () => {
    const drag = vi.fn();
    const fixed = vi.fn();
    render(<AndroidMapFallback><Marker coordinate={region} draggable onDragEnd={drag} /><Marker coordinate={region} onDragEnd={fixed} /></AndroidMapFallback>);
    bridge.props.onEvent({ type: 'drag', id: '0', ...region });
    bridge.props.onEvent({ type: 'drag', id: '1', ...region });
    expect(drag).toHaveBeenCalledOnce();
    expect(fixed).not.toHaveBeenCalled();
  });
  it('redirects every Android maps import while preserving iOS and web resolution', () => {
    const module = { exports: {} as any };
    const requireMock = (id: string) => id === 'path' ? { resolve, join } : id === 'fs' ? { realpathSync: (p: string) => p } : { getDefaultConfig: () => ({ resolver: {}, transformer: {} }) };
    new Function('require', 'module', '__dirname', readFileSync(resolve('metro.config.js'), 'utf8'))(requireMock, module, process.cwd());
    const next = vi.fn(() => ({ type: 'sourceFile', filePath: 'original' }));
    const request = module.exports.resolver.resolveRequest;
    expect(request({ resolveRequest: next }, 'react-native-maps', 'android').filePath).toContain('react-native-maps.android.tsx');
    expect(next).not.toHaveBeenCalled();
    expect(request({ resolveRequest: next }, 'react-native-maps', 'ios').filePath).toBe('original');
    expect(request({ resolveRequest: next }, 'react-native-maps', 'web').filePath).toContain('shims');
  });
});
