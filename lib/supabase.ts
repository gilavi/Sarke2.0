// Hermes lacks crypto.getRandomValues, which Supabase's PKCE flow needs to
// generate the code verifier. This polyfill must load before @supabase/supabase-js.
import 'react-native-get-random-values';
import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import { AppState, type AppStateStatus } from 'react-native';
import { secureSessionStorage } from './secureSessionStorage';

const extra = Constants.expoConfig?.extra ?? {};
export const SUPABASE_URL = extra.supabaseUrl as string;
export const SUPABASE_ANON_KEY = extra.supabaseAnonKey as string;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error('Supabase credentials missing from app.json "extra".');
}

// The storage key supabase-js v2 derives for session persistence when no
// custom `storageKey` is passed (keep it that way — a custom key would orphan
// every existing session). Exported so the offline boot path
// (lib/sessionBootstrap.ts) reads the exact same blob the client writes.
export const SUPABASE_AUTH_STORAGE_KEY = `sb-${new URL(SUPABASE_URL).hostname.split('.')[0]}-auth-token`;

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    // Keychain (iOS) / EncryptedSharedPreferences-backed SQLite (Android) via
    // expo-secure-store, with a one-shot migration from AsyncStorage so
    // pre-existing sessions are lifted forward instead of being wiped. See
    // lib/secureSessionStorage.ts for the chunking + fallback story.
    storage: secureSessionStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    flowType: 'pkce',
  },
});

// Per Supabase RN docs: the auto-refresh interval keeps running while the app
// is backgrounded, then fires a burst of network calls on resume. Bind it to
// AppState so it pauses on background and resumes on active - cleaner foreground
// handover, no "mushy" stall right after the app comes back.
let appStateSub: ReturnType<typeof AppState.addEventListener> | null = null;
if (!appStateSub) {
  appStateSub = AppState.addEventListener('change', (next: AppStateStatus) => {
    if (next === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}

export const STORAGE_BUCKETS = {
  supportFiles: 'support-files',
  certificates: 'certificates',
  answerPhotos: 'answer-photos',
  pdfs: 'pdfs',
  signatures: 'signatures',
  remoteSignatures: 'remote-signatures',
  projectFiles: 'project-files',
  incidentPhotos: 'incident-photos',
  reportPhotos: 'report-photos',
} as const;
