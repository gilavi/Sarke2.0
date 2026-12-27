
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { usePdfUsage, useInvalidatePdfUsage } from '@/lib/usePdfUsage';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/lib/supabase', () => ({ supabase: { rpc } }));
vi.mock('@/lib/auth', () => ({ useAuth: vi.fn() }));

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  rpc.mockReset();
  vi.mocked(useAuth).mockReturnValue({ user: { id: 'u1' } } as never);
});

describe('usePdfUsage', () => {
  it('is disabled when no user is signed in', () => {
    vi.mocked(useAuth).mockReturnValue({ user: null } as never);
    const { result } = renderHook(usePdfUsage, { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    { giftStatus: 'scheduled', status: 'free', isLocked: true },
    { giftStatus: 'active', status: 'active', isLocked: false },
    { giftStatus: 'expired', status: 'expired', isLocked: true },
  ])('uses the server entitlement for a $giftStatus gift', async state => {
    const data = { count: 1000, limit: null, expiresAt: null, lifetime: false, cancelledAt: null,
      giftStartsOn: '2099-01-01', giftEndsOn: '2099-01-30', ...state };
    rpc.mockResolvedValue({ data, error: null });
    const { result } = renderHook(usePdfUsage, { wrapper });
    await waitFor(() => expect(result.current.data).toEqual(data));
    expect(rpc).toHaveBeenCalledWith('get_my_package_access');
  });

  it('reports server errors instead of assuming the user has access', async () => {
    const error = new Error('unavailable');
    rpc.mockResolvedValue({ data: null, error });
    const { result } = renderHook(usePdfUsage, { wrapper });
    await waitFor(() => expect(result.current.error).toBe(error));
    expect(result.current.data).toBeUndefined();
  });
});

describe('useInvalidatePdfUsage', () => {
  it('returns a callable that invalidates usage', () => {
    const { result } = renderHook(useInvalidatePdfUsage, { wrapper });
    expect(result.current).not.toThrow();
  });
});
