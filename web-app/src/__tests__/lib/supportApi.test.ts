import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { fileMime, supportApi } from '@/features/support/supportApi';

describe('support attachments', () => {
  it('permits supported files within the server size bound', () => {
    expect(fileMime('შეკითხვა.PDF', 10 * 1024 * 1024)).toBe('application/pdf');
    expect(fileMime('ფოტო.jpg', 100)).toBe('image/jpeg');
  });
  it('rejects executable formats, path names, controls and empty/oversize files', () => {
    for (const [name, size] of [['x.html', 5], ['x.svg', 5], ['../x.pdf', 5], ['x\n.pdf', 5], ['x.pdf', 0], ['x.pdf', 10485761]] as const)
      expect(() => fileMime(name, size)).toThrow();
  });
  it('requests a short-lived private download rather than a public URL', async () => {
    const createSignedUrl = vi.fn().mockResolvedValue({ data: { signedUrl: 'https://example.invalid/private-download' }, error: null });
    const from = vi.fn(() => ({ createSignedUrl }));
    const api = supportApi({ storage: { from } } as unknown as SupabaseClient);
    await api.download({ id: 'file', thread_id: 'thread', name: 'x.pdf', mime: 'application/pdf', ready: true, size_bytes: 1 });
    expect(from).toHaveBeenCalledWith('support-files');
    expect(createSignedUrl).toHaveBeenCalledWith('thread/file', 60, { download: 'x.pdf' });
  });
  it('does not treat a missing download URL as success', async () => {
    const api = supportApi({ storage: { from: () => ({ createSignedUrl: async () => ({ data: null, error: null }) }) } } as unknown as SupabaseClient);
    await expect(api.download({ id: 'f', thread_id: 't', name: 'x.txt', mime: 'text/plain', ready: true, size_bytes: 1 })).rejects.toThrow('File unavailable');
  });
});
