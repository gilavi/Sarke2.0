import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => {
  process.env.EXPO_PUBLIC_ANDROID_AUTH_PAUSED_UNTIL = '2030-01-02T12:00:00.000Z';
  return { platform: { OS: 'android' }, resume: undefined as undefined | (() => void), remove: vi.fn() };
});
vi.mock('react-native', () => ({
  Platform: native.platform,
  AppState: {
    addEventListener: (_event: string, listener: () => void) => {
      native.resume = listener;
      return { remove: native.remove };
    },
  },
}));

import { assertAuthAvailable, AUTH_PAUSED_UNTIL, isAuthMaintenanceActive } from '../../lib/authMaintenance';
import { useAuthMaintenance } from '../../hooks/useAuthMaintenance';

const deadline = Date.parse(AUTH_PAUSED_UNTIL);
afterEach(() => {
  vi.useRealTimers();
  native.platform.OS = 'android';
  vi.clearAllMocks();
});

describe('temporary Android authentication pause', () => {
  it('blocks before the deadline and restores exactly at expiry', () => {
    expect(isAuthMaintenanceActive('android', deadline - 1)).toBe(true);
    expect(isAuthMaintenanceActive('android', deadline)).toBe(false);
  });
  it.each(['ios', 'web'])('leaves %s authentication available', platform => {
    expect(isAuthMaintenanceActive(platform, deadline - 1000)).toBe(false);
  });
  it.each(['', 'invalid-date'])('leaves authentication available without a valid deadline (%s)', until => {
    expect(isAuthMaintenanceActive('android', deadline - 1000, until)).toBe(false);
  });
  it('does not restart the pause when an update is received after expiry', () => {
    expect(isAuthMaintenanceActive('android', deadline + 86_400_000)).toBe(false);
  });
  it('guards Android requests but never rejects iOS or expired requests', () => {
    vi.useFakeTimers();
    vi.setSystemTime(deadline - 1000);
    expect(() => assertAuthAvailable()).toThrow('AuthMaintenance');
    native.platform.OS = 'ios';
    expect(() => assertAuthAvailable()).not.toThrow();
    native.platform.OS = 'android';
    vi.setSystemTime(deadline);
    expect(() => assertAuthAvailable()).not.toThrow();
  });
  it('restores an open auth screen at expiry and cleans up listeners', () => {
    vi.useFakeTimers();
    vi.setSystemTime(deadline - 1000);
    const { result, unmount } = renderHook(() => useAuthMaintenance());
    expect(result.current).toBe(true);
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBe(false);
    unmount();
    expect(native.remove).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });
  it('rechecks expiry after the app resumes from the background', () => {
    vi.useFakeTimers();
    vi.setSystemTime(deadline - 1000);
    const { result, unmount } = renderHook(() => useAuthMaintenance());
    vi.setSystemTime(deadline + 1);
    act(() => native.resume?.());
    expect(result.current).toBe(false);
    unmount();
  });
});
