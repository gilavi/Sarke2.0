import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ visible: false, images: [] as any[] }));
vi.mock('../../components/maps/useMapCardVisibility', () => ({ useMapCardVisibility: () => ({ ref: { current: null }, visible: state.visible }) }));
vi.mock('expo-image', () => ({ Image: (props: any) => { state.images.push(props); return <div data-testid="tile" />; } }));
import { StaticStreetMap } from '../../components/maps/StaticStreetMap';
afterEach(() => { cleanup(); state.images = []; state.visible = false; });
it('requests no images for an offscreen card', () => {
  render(<StaticStreetMap latitude={41} longitude={44} width={390} height={180} />);
  expect(screen.queryAllByTestId('tile')).toHaveLength(0);
});
it('identifies and disk-caches visible street tiles, then unmounts them offscreen', () => {
  state.visible = true;
  const view = render(<StaticStreetMap latitude={41} longitude={44} width={390} height={180} />);
  expect(state.images.length).toBeGreaterThan(0);
  for (const image of state.images) {
    expect(image.cachePolicy).toBe('disk');
    expect(image.source.headers['User-Agent']).toContain('HubbleAndroid');
    expect(image.source.headers['Cache-Control']).toBeUndefined();
    expect(image.source.uri).toMatch(/^https:\/\/tile\.openstreetmap\.org\/16\//);
  }
  state.visible = false;
  view.rerender(<StaticStreetMap latitude={41} longitude={44} width={390} height={180} />);
  expect(screen.queryAllByTestId('tile')).toHaveLength(0);
});
