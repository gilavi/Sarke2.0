import React from 'react';
import { render, fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ locked: true, loading: false, prompt: vi.fn(), replace: vi.fn(), mount: vi.fn(), os: 'android' }));
vi.mock('../../features/activation/ActivationProvider', () => ({ useActivation: () => state }));
vi.mock('expo-router', () => ({ useRouter: () => ({ replace: state.replace }) }));
vi.mock('react-native', () => ({
  Platform: { get OS() { return state.os; } }, ActivityIndicator: () => <span>loading</span>,
  View: ({ children, onTouchStart, onTouchMove, onTouchEnd, ...props }: any) => <div
    data-testid={onTouchStart ? 'boundary' : undefined}
    data-pointer={props.pointerEvents} onTouchStart={e => onTouchStart?.({ nativeEvent: e.changedTouches[0] })}
    onTouchMove={e => onTouchMove?.({ nativeEvent: e.changedTouches[0] })} onTouchEnd={onTouchEnd}>{children}</div>,
}));
import { ActivationRoute } from '../../features/activation/ActivationRoute';
import { ActivationBoundary } from '../../features/activation/ActivationBoundary';
function Protected() { state.mount(); return <span>protected</span>; }
beforeEach(() => { vi.clearAllMocks(); state.locked = true; state.loading = false; state.os = 'android'; });
describe('Android access boundaries', () => {
  it('never mounts a protected deep-linked screen while inactive', () => {
    const view = render(<ActivationRoute name="projects/[id]"><Protected /></ActivationRoute>);
    expect(state.mount).not.toHaveBeenCalled(); expect(state.replace).toHaveBeenCalledWith('/(tabs)/home');
    expect(state.prompt).toHaveBeenCalled(); view.unmount();
  });
  it('waits for initial entitlement lookup without mounting a protected screen', () => {
    state.loading = true;
    render(<ActivationRoute name="calendar"><Protected /></ActivationRoute>);
    expect(state.mount).not.toHaveBeenCalled(); expect(state.prompt).not.toHaveBeenCalled();
  });
  it('allows profile and More, and leaves iOS behavior intact', () => {
    const view = render(<ActivationRoute name="profile"><Protected /></ActivationRoute>);
    expect(state.mount).toHaveBeenCalled(); view.unmount(); state.mount.mockClear(); state.os = 'ios';
    render(<ActivationRoute name="projects"><Protected /></ActivationRoute>); expect(state.mount).toHaveBeenCalled();
  });
  it('distinguishes scrolling from a tap on locked Home', () => {
    const view = render(<ActivationBoundary><span>Home</span></ActivationBoundary>);
    const boundary = view.getByTestId('boundary');
    fireEvent.touchStart(boundary, { changedTouches: [{ pageX: 10, pageY: 10 }] });
    fireEvent.touchMove(boundary, { changedTouches: [{ pageX: 10, pageY: 200 }] });
    fireEvent.touchEnd(boundary); expect(state.prompt).not.toHaveBeenCalled();
    fireEvent.touchStart(boundary, { changedTouches: [{ pageX: 10, pageY: 10 }] }); fireEvent.touchEnd(boundary);
    expect(state.prompt).toHaveBeenCalledTimes(1);
  });
});
