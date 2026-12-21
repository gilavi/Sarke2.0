import { beforeEach, describe, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({
  values: new Map<string,string>(), remove: vi.fn(), secretDelete: vi.fn(),
  signOut: vi.fn(), cancelQueries: vi.fn(), clear: vi.fn(),
}));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: {
  setItem: async (k:string,v:string) => { m.values.set(k,v); },
  getItem: async (k:string) => m.values.get(k) ?? null,
  removeItem: async (k:string) => { m.values.delete(k); },
  getAllKeys: async () => [...m.values.keys()],
  multiRemove: async (keys:string[]) => { keys.forEach(k => m.values.delete(k)); },
} }));
vi.mock('../../lib/supabase', () => ({ supabase: { auth: { signOut:m.signOut,stopAutoRefresh:vi.fn() } }, SUPABASE_AUTH_STORAGE_KEY:'sb-fixture-auth-token' }));
vi.mock('../../lib/secureSessionStorage', () => ({ eraseSecureSession: m.secretDelete }));
vi.mock('expo-secure-store', () => ({ deleteItemAsync:vi.fn() }));
vi.mock('../../lib/queryClient', () => ({ queryClient:{cancelQueries:m.cancelQueries,clear:m.clear} }));
vi.mock('../../lib/imageOfflineCache', () => ({ purgeSignedUrlMemo:vi.fn() }));
vi.mock('expo-image', () => ({ Image:{clearMemoryCache:vi.fn(),clearDiskCache:vi.fn()} }));
vi.mock('expo-notifications', () => ({ cancelAllScheduledNotificationsAsync:vi.fn(),dismissAllNotificationsAsync:vi.fn() }));
vi.mock('expo-file-system/legacy', () => ({
  documentDirectory:'file:///app/files/',cacheDirectory:'file:///app/cache/',
  getInfoAsync:async()=>({exists:true}),
  readDirectoryAsync:async (path:string)=>path.endsWith('signature-cache/') ? ['expert.dataurl'] : ['signature-cache','invoice.pdf','expo-updates','font.ttf'],
  deleteAsync:m.remove,
}));
import { purgeDeletedAccountStorage, resumeDeletedAccountCleanup } from '../../lib/storage-purge';
beforeEach(()=>{ vi.clearAllMocks(); m.values.clear(); m.secretDelete.mockReset(); });
describe('confirmed account local erasure',()=>{
  it('clears drafts, calendars, secret session and media, preserving app runtime files',async()=>{
    m.values.set('@calendar:schedules','private'); m.values.set('@outbox:queue','private');
    await purgeDeletedAccountStorage();
    expect(m.values.size).toBe(0);
    expect(m.signOut).toHaveBeenCalledWith({scope:'local'});
    expect(m.secretDelete).toHaveBeenCalledWith('sb-fixture-auth-token');
    expect(m.remove).toHaveBeenCalledWith('file:///app/files/signature-cache/expert.dataurl',{idempotent:true});
    expect(m.remove).toHaveBeenCalledWith('file:///app/cache/invoice.pdf',{idempotent:true});
    expect(m.remove.mock.calls.some(([path])=>/expo-updates|font\.ttf/.test(path))).toBe(false);
  });
  it('does not hide a cleanup error and retries from its non-identifying marker',async()=>{
    m.values.set('private','data');
    m.secretDelete.mockRejectedValueOnce(Error('locked'));
    await expect(purgeDeletedAccountStorage()).rejects.toThrow('locked');
    expect(m.values.get('@account-deletion:cleanup')).toBe('1');
    await expect(resumeDeletedAccountCleanup()).resolves.toBe(true);
    expect(m.values.size).toBe(0);
    await expect(resumeDeletedAccountCleanup()).resolves.toBe(false);
  });
});
