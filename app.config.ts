import type { ExpoConfig } from 'expo/config';

/**
 * Dynamic Expo config (replaces the former static app.json).
 *
 * The environment is selected by `APP_ENV` (development | staging | production),
 * defaulting to production. This file is the single source of truth for
 * per-environment app identity + backend wiring.
 *
 * NOTE: this file must be self-contained. Expo's config loader transpiles
 * app.config.ts itself but resolves nested `require()`s through Node, which
 * cannot load a sibling `.ts` module - so the env table is inlined here rather
 * than imported from `config/env.ts`.
 *
 * Everything not parameterized by `env` below is byte-identical to the
 * pre-refactor app.json - verified with `npx expo config --type public --json`.
 *
 * The resolved values flow into `extra` and are read at runtime via
 * `Constants.expoConfig.extra` (see `lib/supabase.ts`, `lib/crashReporting.ts`).
 */

type AppEnv = 'development' | 'staging' | 'production';

interface EnvConfig {
  appEnv: AppEnv;
  /** Display name (Home screen / App Store). */
  name: string;
  /** iOS `bundleIdentifier` and Android `package` (kept in lockstep). */
  bundleId: string;
  /** Deep-link scheme. Distinct per variant so side-by-side installs route correctly. */
  scheme: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  /** EAS Update channel this variant listens on. `null` for the dev client. */
  channel: string | null;
  /** Sentry `environment` tag. */
  sentryEnv: string;
}

/** Resolve APP_ENV, defaulting to production for any unset/unknown value (fail-safe). */
function resolveAppEnv(): AppEnv {
  const raw = process.env.APP_ENV;
  if (raw === 'staging' || raw === 'development') return raw;
  return 'production';
}

// --- Production (the live App Store app) ------------------------------------
// MUST stay byte-identical to the pre-refactor app.json so the production build
// keeps its Apple identity and EAS Update continuity.
const PRODUCTION: EnvConfig = {
  appEnv: 'production',
  name: 'Hubble',
  bundleId: 'ge.sarke2.app',
  scheme: 'sarke2',
  supabaseUrl: 'https://seskuthiopywrgntsgfw.supabase.co',
  supabaseAnonKey: 'sb_publishable_OF_L2E27-Uv8MMw87fWfSA_znD7moYY',
  channel: 'production',
  sentryEnv: 'production',
};

// --- Staging (separate installable app, internal distribution) --------------
// Staging Supabase publishable (non-secret) values - hardcoded as defaults the
// same way PRODUCTION is, so `eas update`/`build` resolve them WITHOUT a local
// `.env` (EAS evaluates app.config with EXPO_NO_DOTENV=1, which skips .env).
// Env vars still override for per-machine flexibility (e.g. a different staging
// project), so `.env` continues to work for local dev.
const STAGING_SUPABASE_URL = process.env.STAGING_SUPABASE_URL ?? 'https://oiwkfzadftmgmshidyqx.supabase.co';
const STAGING_SUPABASE_ANON_KEY =
  process.env.STAGING_SUPABASE_ANON_KEY ?? 'sb_publishable_if2XIf1WB03rHEC0PQKNSg_eJ4frwNu';

const STAGING: EnvConfig = {
  appEnv: 'staging',
  name: 'Hubble (Staging)',
  bundleId: 'ge.sarke2.app.staging',
  scheme: 'sarke2staging',
  supabaseUrl: STAGING_SUPABASE_URL,
  supabaseAnonKey: STAGING_SUPABASE_ANON_KEY,
  channel: 'staging',
  sentryEnv: 'staging',
};

// --- Local development (dev client) -----------------------------------------
// Defaults to the staging backend (or a local Supabase stack via DEV_* vars).
const DEVELOPMENT: EnvConfig = {
  appEnv: 'development',
  name: 'Hubble (Dev)',
  bundleId: 'ge.sarke2.app.dev',
  scheme: 'sarke2dev',
  supabaseUrl: process.env.DEV_SUPABASE_URL ?? STAGING_SUPABASE_URL,
  supabaseAnonKey: process.env.DEV_SUPABASE_ANON_KEY ?? STAGING_SUPABASE_ANON_KEY,
  channel: null,
  sentryEnv: 'development',
};

const ENV_TABLE: Record<AppEnv, EnvConfig> = {
  production: PRODUCTION,
  staging: STAGING,
  development: DEVELOPMENT,
};

const env = ENV_TABLE[resolveAppEnv()];

// Android releases belong to a separate Expo project. Explicitly select it
// locally; EAS_BUILD_PLATFORM also keeps remote Android builds on that project.
// Default/iOS config retains its existing project and update URL.
const isAndroidRelease =
  process.env.SARKE_PLATFORM === 'android' || process.env.EAS_BUILD_PLATFORM === 'android';
const easProject = isAndroidRelease
  ? { owner: 'kitailo0427', id: '14e23efd-e215-4bb7-8ddd-963aa15622da' }
  : { owner: 'hubble-ge', id: 'ab800403-36c4-4673-8dd8-dfc75b66d14b' };

// --- Guardrails (plan risk R1) ----------------------------------------------
// 1) Fail closed if the EAS build profile and APP_ENV disagree. EAS sets
//    EAS_BUILD_PROFILE during `eas build`; a mismatch would otherwise ship a
//    binary pointing at the wrong backend / wrong channel.
const profile = process.env.EAS_BUILD_PROFILE;
if (profile === 'production' || profile === 'staging' || profile === 'development') {
  if (profile !== env.appEnv) {
    throw new Error(
      `[app.config] EAS build profile "${profile}" does not match APP_ENV "${env.appEnv}". ` +
        'Refusing to build to avoid pointing the app at the wrong environment. ' +
        'Use the env-pinned npm scripts (build:staging / build:production).',
    );
  }
}
// 2) Non-production builds must have real Supabase credentials wired (Phase 0.B).
if (env.appEnv !== 'production' && (!env.supabaseUrl || !env.supabaseAnonKey)) {
  const prefix = env.appEnv.toUpperCase();
  throw new Error(
    `[app.config] Missing Supabase credentials for APP_ENV="${env.appEnv}". ` +
      `Set ${prefix}_SUPABASE_URL and ${prefix}_SUPABASE_ANON_KEY (or STAGING_* fallback).`,
  );
}

const config: ExpoConfig = {
  name: env.name,
  slug: 'sarke2',
  // Android 1.2.2 native sources verified against EAS build 3a232d55.
  version: isAndroidRelease ? '1.2.2' : '1.2.1',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  scheme: env.scheme,
  newArchEnabled: true,
  updates: {
    url: `https://u.expo.dev/${easProject.id}`,
  },
  runtimeVersion: {
    policy: 'appVersion',
  },
  splash: {
    image: './assets/splash-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#F6F2EA',
  },
  assetBundlePatterns: ['assets/**/*'],
  ios: {
    supportsTablet: false,
    requireFullScreen: true,
    bundleIdentifier: env.bundleId,
    buildNumber: '1',
    usesAppleSignIn: true,
    infoPlist: {
      NSCameraUsageDescription:
        'კამერა გამოიყენება ხარაჩოს და ქამრების ფოტოების ატვირთვისთვის.',
      NSPhotoLibraryUsageDescription: 'ფოტოების არჩევა სისტემის ბიბლიოთეკიდან.',
      NSPhotoLibraryAddUsageDescription: 'საჭიროა ფოტოების შესანახად',
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#F6F2EA',
    },
    package: env.bundleId,
    versionCode: isAndroidRelease ? 7 : 1,
    ...(isAndroidRelease ? {
      // Match the permissions already shipped in Android 1.2.2 (7).
      blockedPermissions: [
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.READ_MEDIA_AUDIO',
        'android.permission.READ_MEDIA_IMAGES',
        'android.permission.READ_MEDIA_VIDEO',
        'android.permission.READ_MEDIA_VISUAL_USER_SELECTED',
        'android.permission.RECORD_AUDIO',
        'android.permission.WRITE_EXTERNAL_STORAGE',
      ],
    } : {}),
    edgeToEdgeEnabled: true,
    softwareKeyboardLayoutMode: 'resize',
    permissions: [],
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: [
    ...(isAndroidRelease ? [
      ['expo-camera', { microphonePermission: false, recordAudioAndroid: false }] as [string, Record<string, unknown>],
      ['expo-media-library', { granularPermissions: [] }] as [string, Record<string, unknown>],
    ] : []),
    'expo-router',
    [
      'expo-image-picker',
      {
        photosPermission: 'აპი ითხოვს წვდომას გალერეაზე ფოტოების ასატვირთად.',
        cameraPermission: 'კამერა გამოიყენება ფოტოების გადასაღებად.',
      },
    ],
    'expo-secure-store',
    [
      'expo-notifications',
      {
        icon: './assets/icon.png',
        color: '#147A4F',
      },
    ],
    [
      '@sentry/react-native/expo',
      {
        // Overridable per environment via SENTRY_ORG / SENTRY_PROJECT env vars.
        organization: process.env.SENTRY_ORG ?? 'hubble-pk',
        project: process.env.SENTRY_PROJECT ?? 'hubble-mobile',
        url: 'https://sentry.io/',
      },
    ],
    'expo-font',
    'expo-web-browser',
    'expo-apple-authentication',
  ],
  extra: {
    supabaseUrl: env.supabaseUrl,
    supabaseAnonKey: env.supabaseAnonKey,
    appEnv: env.appEnv,
    googleIosClientId: '',
    googleAndroidClientId: '',
    googleWebClientId: '',
    useMockData: false,
    router: {},
    eas: {
      projectId: easProject.id,
    },
  },
  experiments: {
    typedRoutes: false,
  },
  owner: easProject.owner,
};

export default config;
