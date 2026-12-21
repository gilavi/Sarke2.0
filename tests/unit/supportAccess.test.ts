import { describe, it, expect, vi } from 'vitest';
vi.mock('../../lib/supabase', () => ({ STORAGE_BUCKETS: { supportFiles: 'support-files' } }));
import { fileMime } from '../../features/support/supportApi';
import { allowedWithoutPackage } from '../../features/activation/policy';

describe('customer support access', () => {
  it('allows the exact support route without unlocking unrelated work routes', () => {
    expect(allowedWithoutPackage('support')).toBe(true);
    for (const route of ['support/admin', 'projects', 'inspection/new']) expect(allowedWithoutPackage(route)).toBe(false);
  });
  it('validates picker uploads before native binary transfer', () => {
    expect(fileMime('ფოტო.JPG', 200)).toBe('image/jpeg');
    for (const [name, size] of [['file.svg', 10], ['../file.pdf', 10], ['file.pdf', 0], ['file.pdf', 10485761]] as const)
      expect(() => fileMime(name, size)).toThrow();
  });
});
