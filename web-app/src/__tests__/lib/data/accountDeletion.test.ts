import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ invoke: vi.fn(), signOut: vi.fn() }));
vi.mock('@/lib/supabase', () => ({ supabase: { functions: { invoke: mocks.invoke }, auth: { signOut: mocks.signOut } } }));
import { deleteAccount } from '@/lib/data/account';
beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); sessionStorage.clear(); });
describe('account deletion', () => {
  it('clears dashboard data only after confirmed server erasure', async () => {
    localStorage.setItem('hubble-theme','dark'); sessionStorage.setItem('hubble-pending-create','private draft');
    localStorage.setItem('unrelated-site-setting','keep');
    mocks.invoke.mockResolvedValue({ data: { ok: true }, error: null });
    await deleteAccount();
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(sessionStorage.getItem('hubble-pending-create')).toBeNull();
    expect(localStorage.getItem('hubble-theme')).toBeNull();
    expect(localStorage.getItem('unrelated-site-setting')).toBe('keep');
  });
  it.each([{ data: { pending: true }, error: null }, { data: null, error: { message:'failed' } }])('keeps the session for retry when deletion is incomplete', async response => {
    mocks.invoke.mockResolvedValue(response);
    await expect(deleteAccount()).rejects.toThrow();
    expect(mocks.signOut).not.toHaveBeenCalled();
  });
});
