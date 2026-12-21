import { describe, expect, it } from 'vitest';
import { eraseAccount, type FileTarget } from '../../supabase/functions/delete-account/erase';

function fixture(count: number) {
  let files: FileTarget[] = Array.from({ length: count }, (_, n) => ({ bucket_id: n % 2 ? 'pdfs' : 'signatures', object_name: `${n}` }));
  const removed: string[] = [];
  let finished = false;
  const store = {
    prepare: async () => {},
    nextFiles: async () => files.slice(0, 100),
    removeFiles: async (_bucket: string, names: string[]) => { removed.push(...names); },
    acknowledge: async (batch: FileTarget[]) => { files = files.filter(f => !batch.includes(f)); },
    finish: async () => { finished = true; },
  };
  return { store, removed, finished: () => finished };
}
describe('account erasure', () => {
  it('removes every page across buckets before erasing identity', async () => {
    const f = fixture(1205);
    await eraseAccount(f.store, Date.now() + 10000);
    expect(new Set(f.removed).size).toBe(1205);
    expect(f.finished()).toBe(true);
  });
  it('preserves retry state on Storage failure and does not falsely finish', async () => {
    const f = fixture(205);
    const remove = f.store.removeFiles;
    f.store.removeFiles = async () => { throw Error('Storage unavailable'); };
    await expect(eraseAccount(f.store, Date.now() + 10000)).rejects.toThrow();
    expect(f.finished()).toBe(false);
    f.store.removeFiles = remove;
    await eraseAccount(f.store, Date.now() + 10000);
    expect(new Set(f.removed).size).toBe(205);
    expect(f.finished()).toBe(true);
  });
  it('does not claim completion when its time budget is exhausted', async () => {
    const f = fixture(1);
    await expect(eraseAccount(f.store, 0, () => 1)).rejects.toThrow('incomplete');
    expect(f.finished()).toBe(false);
  });
  it('rescans before finalization and propagates final database failure', async () => {
    const f = fixture(0); let scans = 0;
    f.store.prepare = async () => { scans++; };
    f.store.finish = async () => { throw Error('Database unavailable'); };
    await expect(eraseAccount(f.store, Date.now() + 10000)).rejects.toThrow('Database unavailable');
    expect(scans).toBe(2);
  });
});
