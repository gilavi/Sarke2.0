import AsyncStorage from '@react-native-async-storage/async-storage';

// Prefixes for any AsyncStorage key that holds user-specific draft data we
// must never leak across accounts on a shared device.
//
// `home_cache_*` and `regulation_seen_*` are user-specific reads (projects,
// inspections, "regulation seen by THIS expert" markers) - leaving them on
// disk lets a second account see the previous user's content for ~1s before
// the live fetch overwrites it.
const USER_SCOPED_PREFIXES = [
  'wizard:',
  'bobcat-wizard:',
  'excavator-wizard:',
  'ge-wizard:',
  '@offline:',
  '@outbox:',
  '@profile:',
  'pending-signatures',
  'pending-pdf-uploads',
  'home_cache_',
  'regulation_seen_',
  'regulations_last_fetch',
  'regulation_date_',
  'projects_view_pref',
  'theme_dark',
  'theme_mode_v2',
  'pdf_language',
  '@calendar:',
  'calendar_migration_',
  'hubble.reminders.',
  'sarke.reminders.',
  'hubble.rq.cache.',
  'sarke.rq.cache.',
  '@errors:',
];

/**
 * Remove every AsyncStorage key that belongs to the previous user's session.
 * Called on sign-out and when the authenticated user id changes, so a second
 * account signing in on the same device cannot flush the first account's
 * queued writes under its own auth token.
 *
 * Never throws - a purge failure must not block sign-out.
 */
export async function purgeUserScopedStorage(): Promise<void> {
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const toRemove = allKeys.filter((k) =>
      USER_SCOPED_PREFIXES.some((p) => k === p || k.startsWith(p)),
    );
    if (toRemove.length > 0) {
      await AsyncStorage.multiRemove(toRemove);
    }
  } catch {
    // Swallow - a purge failure shouldn't block sign-out.
  }
}

const DELETION_CLEANUP_KEY = '@account-deletion:cleanup';
let deletionCleanup: Promise<void> | null = null;

/** After confirmed server erasure, clear this app's local account data. A
 * non-identifying marker retries interrupted cleanup on the next launch. */
export async function purgeDeletedAccountStorage(): Promise<void> {
  if (deletionCleanup) return deletionCleanup;
  deletionCleanup = (async () => {
    await AsyncStorage.setItem(DELETION_CLEANUP_KEY, '1');
    const [{ supabase, SUPABASE_AUTH_STORAGE_KEY }, { eraseSecureSession }, fs, secure,
      { queryClient }, { Image }, notifications] = await Promise.all([
      import('./supabase'), import('./secureSessionStorage'), import('expo-file-system/legacy'),
      import('expo-secure-store'), import('./queryClient'), import('expo-image'), import('expo-notifications'),
    ]);
    await supabase.auth.stopAutoRefresh();
    // Read/remove chunk metadata before ordinary signOut's best-effort adapter
    // can discard it; otherwise a failed chunk deletion could become untrackable.
    await eraseSecureSession(SUPABASE_AUTH_STORAGE_KEY);
    await eraseSecureSession(`${SUPABASE_AUTH_STORAGE_KEY}-code-verifier`);
    await supabase.auth.signOut({ scope: 'local' });
    await queryClient.cancelQueries();
    queryClient.clear();
    for (const prefix of ['hubble.google.', 'sarke.google.']) {
      for (const suffix of ['accessToken', 'refreshToken', 'expiresAt']) {
        await secure.deleteItemAsync(prefix + suffix);
      }
    }
    await notifications.cancelAllScheduledNotificationsAsync();
    await notifications.dismissAllNotificationsAsync();
    await Image.clearMemoryCache();
    await Image.clearDiskCache();
    const { purgeSignedUrlMemo } = await import('./imageOfflineCache');
    purgeSignedUrlMemo();
    // Only app-owned document/media directories. Never remove Expo update assets,
    // databases or the root sandbox itself. Preserve dirs used by memoized helpers.
    const dirs = new Set(['image-display-cache', 'signature-cache', 'pdf-photo-cache',
      'offline-uploads', 'pdf-upload-staging', 'map-card-snapshots', 'Print',
      'ImagePicker', 'ImageManipulator', 'Camera', 'DocumentPicker']);
    for (const base of new Set([fs.documentDirectory, fs.cacheDirectory])) {
      if (!base) continue;
      const info = await fs.getInfoAsync(base);
      if (!info.exists) continue;
      for (const name of await fs.readDirectoryAsync(base)) {
        if (dirs.has(name)) {
          for (const child of await fs.readDirectoryAsync(`${base}${name}/`)) {
            await fs.deleteAsync(`${base}${name}/${child}`, { idempotent: true });
          }
        } else if (/\.(pdf|png|jpe?g|webp|heic|dataurl)$/i.test(name)) {
          await fs.deleteAsync(`${base}${name}`, { idempotent: true });
        }
      }
    }
    // This is account deletion, so preferences and all persisted drafts are erased
    // too. Preserve the retry marker until every operation above has completed.
    const keys = (await AsyncStorage.getAllKeys()).filter(k => k !== DELETION_CLEANUP_KEY);
    if (keys.length) await AsyncStorage.multiRemove(keys);
    await AsyncStorage.removeItem(DELETION_CLEANUP_KEY);
  })();
  try { await deletionCleanup; } finally { deletionCleanup = null; }
}

/** Returns true when a previous confirmed deletion needed local cleanup. */
export async function resumeDeletedAccountCleanup(): Promise<boolean> {
  if (await AsyncStorage.getItem(DELETION_CLEANUP_KEY) !== '1') return false;
  await purgeDeletedAccountStorage();
  return true;
}
