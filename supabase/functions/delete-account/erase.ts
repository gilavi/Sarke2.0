export type FileTarget = { bucket_id: string; object_name: string };
export interface ErasureStore {
  prepare(): Promise<void>;
  nextFiles(): Promise<FileTarget[]>;
  removeFiles(bucket: string, names: string[]): Promise<void>;
  acknowledge(files: FileTarget[]): Promise<void>;
  finish(): Promise<void>;
}

/** Resume a manifest without skipping rows as batches are removed. Never finish
 * after a Storage error; re-removing a successfully removed object is safe. */
export async function eraseAccount(store: ErasureStore, deadline: number, now = Date.now): Promise<void> {
  await store.prepare();
  let rescanned = false;
  while (now() < deadline) {
    const files = await store.nextFiles();
    if (files.length === 0) {
      if (!rescanned) {
        await store.prepare();
        rescanned = true;
        continue;
      }
      await store.finish();
      return;
    }
    for (const bucket of new Set(files.map(f => f.bucket_id))) {
      const group = files.filter(f => f.bucket_id === bucket);
      await store.removeFiles(bucket, group.map(f => f.object_name));
      await store.acknowledge(group);
    }
  }
  throw new Error('Deletion incomplete; retry to resume');
}
