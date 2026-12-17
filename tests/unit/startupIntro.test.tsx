import { useState } from 'react';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { Animated, BackHandler } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INTRO_FAILSAFE_MS, useIntroAnimation } from '../../features/startup/useIntroAnimation';
import StartupGate from '../../features/startup/StartupGate.android';
import OtherPlatformGate from '../../features/startup/StartupGate';

vi.mock('../../features/startup/StartupIntro', () => ({
  StartupIntro: ({ onDone }: { onDone: () => void }) => <button onClick={onDone}>Finish intro</button>,
}));

let completed: (result: { finished: boolean }) => void;
let backPressed: () => boolean;
const stop = vi.fn();
const remove = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Animated, 'timing').mockImplementation(() => ({
    start: (callback: any) => { completed = callback; }, stop, reset: vi.fn(),
  }));
  vi.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler: any) => {
    backPressed = handler; return { remove };
  });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.clearAllMocks(); });

describe('Android startup lifecycle', () => {
  it('finishes once on native completion even if the fallback timer expires', () => {
    const done = vi.fn(); renderHook(() => useIntroAnimation(false, done));
    act(() => { completed({ finished: true }); vi.advanceTimersByTime(INTRO_FAILSAFE_MS); });
    expect(done).toHaveBeenCalledOnce();
    expect(Animated.timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ useNativeDriver: true, duration: 2600 }));
  });
  it('cannot trap the user when the native completion callback is missing', () => {
    const done = vi.fn(); renderHook(() => useIntroAnimation(false, done));
    act(() => vi.advanceTimersByTime(INTRO_FAILSAFE_MS)); expect(done).toHaveBeenCalledOnce();
  });
  it('uses a brief static logo for reduced motion', () => {
    const done = vi.fn(); renderHook(() => useIntroAnimation(true, done));
    expect(Animated.timing).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(250)); expect(done).toHaveBeenCalledOnce();
  });
  it('lets Android back skip the intro without navigating behind it', () => {
    const done = vi.fn(); renderHook(() => useIntroAnimation(false, done));
    act(() => expect(backPressed()).toBe(true)); expect(done).toHaveBeenCalledOnce();
  });
  it('cleans up and ignores late native callbacks after unmount', () => {
    const done = vi.fn(); const { unmount } = renderHook(() => useIntroAnimation(false, done));
    unmount(); act(() => { completed({ finished: true }); vi.advanceTimersByTime(5000); });
    expect(done).not.toHaveBeenCalled(); expect(stop).toHaveBeenCalledOnce(); expect(remove).toHaveBeenCalledOnce();
  });
  it('mounts children immediately, preserves their state, and does not replay on route changes', () => {
    function AppContent({ route }: { route: string }) {
      const [value] = useState('existing-session'); return <span>{route}:{value}</span>;
    }
    const view = render(<StartupGate><AppContent route="login" /></StartupGate>);
    expect(screen.getByText('login:existing-session')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Finish intro'));
    view.rerender(<StartupGate><AppContent route="home" /></StartupGate>);
    expect(screen.queryByText('Finish intro')).not.toBeInTheDocument();
    expect(screen.getByText('home:existing-session')).toBeInTheDocument();
  });
  it('leaves iOS and web untouched', () => {
    render(<OtherPlatformGate><span>Existing app</span></OtherPlatformGate>);
    expect(screen.getByText('Existing app')).toBeInTheDocument();
    expect(screen.queryByText('Finish intro')).not.toBeInTheDocument();
  });
});
