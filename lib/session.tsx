import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { supabase, STORAGE_BUCKETS } from './supabase';
import { isOnline } from './network';
import { cacheUserProfile, readCachedUserProfile, readStoredSession } from './sessionBootstrap';
import { purgeUserScopedStorage, resumeDeletedAccountCleanup } from './storage-purge';
import { purgeSignedUrlMemo } from './imageOfflineCache';
import { logError } from './logError';
import { TERMS_VERSION } from './terms';
import { queryClient } from './queryClient';
import { prefetchFlowStartCaches, warmHomeCaches } from './apiHooks';
import { signatureAsDataUrl } from './imageUrl';
import type { AppUser } from '../types/models';
import { assertAuthAvailable } from './authMaintenance';

const EMAIL_STORAGE_KEY = '@auth:email';

// Dev-only: when expo.extra.useMockData is true, skip Supabase auth and pin a
// fake signed-in user so the post-auth flows can be exercised without a real
// backend. Has no effect in production builds (flag is false in main).
const useMockAuth = Constants.expoConfig?.extra?.useMockData === true;
const MOCK_USER_ID = '00000000-0000-0000-0000-00000000beef';
const MOCK_SESSION = {
  access_token: 'mock-access-token',
  refresh_token: 'mock-refresh-token',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  token_type: 'bearer',
  user: {
    id: MOCK_USER_ID,
    aud: 'authenticated',
    email: 'mock@hubble.dev',
    user_metadata: { first_name: 'Mock', last_name: 'User' },
    app_metadata: {},
    created_at: new Date().toISOString(),
  },
} as unknown as Session;
const MOCK_USER: AppUser = {
  id: MOCK_USER_ID,
  email: 'mock@hubble.dev',
  first_name: 'Mock',
  last_name: 'User',
  created_at: new Date().toISOString(),
  tc_accepted_version: TERMS_VERSION,
  tc_accepted_at: new Date().toISOString(),
  saved_signature_url: null,
};

WebBrowser.maybeCompleteAuthSession();

// Supabase rejects getSession() with this when AsyncStorage holds a
// refresh token the auth server no longer accepts (re-installed app,
// rotated key, expired session). It is an expected transient state on
// boot, not a programmer error - surface it as signed-out, not as a
// red LogBox banner.
function isStaleRefreshToken(err: unknown): boolean {
  const msg =
    typeof err === 'string'
      ? err
      : err instanceof Error
        ? err.message
        : '';
  const lower = msg.toLowerCase();
  return (
    lower.includes('refresh token') &&
    (lower.includes('not found') || lower.includes('invalid') || lower.includes('expired'))
  );
}

type SessionState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; session: Session; user: AppUser | null };

interface SessionCtx {
  state: SessionState;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  /** Native Sign in with Apple (iOS only - Apple guideline 4.8). Resolves
   *  silently when the user dismisses the sheet. On first authorization Apple
   *  returns the full name once; it is persisted to the users row + auth
   *  metadata immediately or it is lost forever. */
  signInWithApple: () => Promise<void>;
  register: (args: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
  }) => Promise<{ needsEmailVerification: boolean }>;
  verifySignupOtp: (email: string, token: string) => Promise<void>;
  resendSignupOtp: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  /** Returns true if an account with this email exists in auth.users.
   *  Backed by the email_exists() RPC; used by the login UI to distinguish
   *  "no such account" from "wrong password". */
  emailExists: (email: string) => Promise<boolean>;
  refreshUser: () => Promise<void>;
  acceptTerms: (version: string) => Promise<void>;
}

const Ctx = createContext<SessionCtx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>(
    useMockAuth
      ? { status: 'signedIn', session: MOCK_SESSION, user: MOCK_USER }
      : { status: 'loading' },
  );

  const loadUser = async (session: Session) => {
    const { data } = await supabase
      .from('users')
      .select()
      .eq('id', session.user.id)
      .maybeSingle();
    const user = (data as AppUser | null) ?? null;
    if (user) void cacheUserProfile(user);
    setState({ status: 'signedIn', session, user });
  };

  useEffect(() => {
    if (useMockAuth) return;
    const cleanupAtBoot = resumeDeletedAccountCleanup().catch(() => true);
    // Track the last authenticated user id so we can detect account switches
    // on a shared device and purge the previous user's draft/offline data
    // before the new user starts writing.
    let lastUserId: string | null = null;
    // Which user id a signed-in state has already been committed for this app
    // session. Gates the cached-profile fast path in safeLoadUser to the
    // FIRST commit (the splash-visible one); later runs go straight to the
    // network reconcile.
    let committedUserId: string | null = null;
    // Which user id the caches were last warmed for. The warm-up fan-out
    // (warmHomeCaches + prefetchFlowStartCaches, ~23 requests) fires once per
    // user per app session — a real login (SIGNED_IN) or an account switch —
    // never again on the hourly TOKEN_REFRESHED / USER_UPDATED events.
    let lastWarmedUserId: string | null = null;
    // getSession() and the INITIAL_SESSION auth event both fire on every
    // launch with the same session; whichever lands first runs safeLoadUser,
    // the other is skipped (dedupes the boot users-row fetch + warm-up).
    let bootLoadedUserId: string | null = null;
    // Epoch guard: a stale getSession() result must not overwrite a later
    // sign-out. Each safe-load gets a token; only the latest may commit state.
    let epoch = 0;
    let cancelled = false;

    const safeLoadUser = async (session: Session, opts?: { forceWarm?: boolean }) => {
      if (await cleanupAtBoot) {
        try {
          await resumeDeletedAccountCleanup();
          const current = (await supabase.auth.getSession()).data.session;
          if (current?.user.id !== session.user.id) { setState({ status: 'signedOut' }); return; }
        } catch { setState({ status: 'signedOut' }); return; }
      }
      const myEpoch = ++epoch;
      // Fast path: on the first commit for this user (cold boot) render
      // signed-in from the cached profile immediately — one AsyncStorage read
      // instead of a users-row round-trip of splash-visible time. The network
      // fetch below reconciles names/terms when it lands (same epoch guard,
      // and AuthGate re-evaluates terms gating on every state commit). True
      // first logins have no cached profile and keep the blocking fetch.
      if (committedUserId !== session.user.id) {
        const cached = await readCachedUserProfile(session.user.id);
        if (cancelled || myEpoch !== epoch) return;
        if (cached) {
          committedUserId = session.user.id;
          setState({ status: 'signedIn', session, user: cached });
        }
      }
      try {
        const { data } = await supabase
          .from('users')
          .select()
          .eq('id', session.user.id)
          .maybeSingle();
        if (cancelled || myEpoch !== epoch) return;
        const user = (data as AppUser | null) ?? null;
        // Cache the profile so the next offline boot can render signed-in
        // without this network fetch (lib/sessionBootstrap.ts).
        if (user) void cacheUserProfile(user);
        committedUserId = session.user.id;
        setState({ status: 'signedIn', session, user });
        // Warm the Home-screen + flow-start caches in the background now that
        // the JWT is provably live (the users-row fetch above just succeeded).
        // ONCE per user per app session: a real login (SIGNED_IN → forceWarm)
        // force-refetches past staleTime to close the JWT-propagation race
        // that could cache an RLS-empty `[]` (see docs/reports/BUG_REPORT.md,
        // "Home shows empty projects after first login"); a boot restore warms
        // with the default staleTime so a fresh persisted cache is a no-op;
        // hourly TOKEN_REFRESHED / USER_UPDATED events never re-fire the
        // fan-out (the focusManager + staleTime binding in lib/queryClient.ts
        // already refreshes stale queries on foreground).
        //
        // Fire-and-forget so a network blip here can't delay post-auth nav.
        if (opts?.forceWarm || lastWarmedUserId !== session.user.id) {
          lastWarmedUserId = session.user.id;
          warmHomeCaches(queryClient, { force: opts?.forceWarm === true });
          // Also warm what creation flows read at their START (template
          // question sets, per-project details) so flows open offline later.
          prefetchFlowStartCaches(queryClient);
          // Disk-cache the reusable expert signature so incident/order PDFs
          // can embed it offline (lib/imageOfflineCache.ts signature cache).
          if (user?.saved_signature_url) {
            void signatureAsDataUrl(STORAGE_BUCKETS.signatures, user.saved_signature_url)
              .catch(() => {});
          }
        }
      } catch (e) {
        if (cancelled || myEpoch !== epoch) return;
        logError(e, 'session.loadUser');
        // Auth says signed-in; profile fetch failed (likely offline). Fall
        // back to the profile cached by the last successful fetch so terms/
        // saved-signature logic keeps working; else keep the session with a
        // null user so the user isn't bounced to login over a transient error.
        const cached = await readCachedUserProfile(session.user.id);
        if (cancelled || myEpoch !== epoch) return;
        committedUserId = session.user.id;
        setState({ status: 'signedIn', session, user: cached });
      }
    };

    // Offline-first boot. With a stored session whose token needs a refresh
    // and no network, getSession() hangs for the platform HTTP timeout
    // (30-60s) and its catch would then bounce the user to login — the app
    // rendered NOTHING offline. So: if NetInfo says offline, or getSession()
    // hasn't settled within 2.5s, commit signed-in straight from the stored
    // auth blob + cached profile. The real getSession()/onAuthStateChange
    // keep running and reconcile (refresh, warm caches, or server-confirmed
    // sign-out) once the network is back.
    let committedOffline = false;
    let getSessionSettled = false;

    const bootFromStoredSession = async () => {
      if (await cleanupAtBoot) { setState({ status: 'signedOut' }); return; }
      if (getSessionSettled || cancelled || committedOffline) return;
      const stored = await readStoredSession();
      if (getSessionSettled || cancelled || committedOffline) return;
      if (!stored) {
        // No blob to restore. getSession() resolves fast when storage is
        // empty (nothing to refresh), so if we got here it's genuinely stuck —
        // show login rather than an endless skeleton.
        setState({ status: 'signedOut' });
        return;
      }
      const cachedUser = await readCachedUserProfile(stored.user.id);
      if (getSessionSettled || cancelled) return;
      committedOffline = true;
      lastUserId = stored.user.id;
      committedUserId = stored.user.id;
      // Deliberately NOT warming caches here — offline prefetches are doomed;
      // the reconciled safeLoadUser() run warms them when network returns.
      setState({ status: 'signedIn', session: stored, user: cachedUser });
    };

    const offlineBootTimer = setTimeout(() => {
      void bootFromStoredSession();
    }, 2500);
    void isOnline().then((online) => {
      if (!online) void bootFromStoredSession();
    }).catch(() => {});

    supabase.auth.getSession().then(({ data }) => {
      getSessionSettled = true;
      clearTimeout(offlineBootTimer);
      if (cancelled) return;
      if (data.session) {
        lastUserId = data.session.user.id;
        // Skip when the INITIAL_SESSION listener beat us to the same user —
        // the two paths fire on every launch with the same session.
        if (bootLoadedUserId !== data.session.user.id) {
          bootLoadedUserId = data.session.user.id;
          void safeLoadUser(data.session);
        }
      } else if (!committedOffline) {
        setState({ status: 'signedOut' });
      }
    }).catch((e) => {
      getSessionSettled = true;
      clearTimeout(offlineBootTimer);
      if (cancelled) return;
      // Stale/invalid refresh token from a previous install or expired
      // session - clear it so the next boot starts clean, and treat as
      // a normal signed-out boot. Don't log: this isn't an error worth
      // surfacing to the dev LogBox or the on-device error ring. This is
      // server-confirmed, so it overrides an offline-committed session.
      if (isStaleRefreshToken(e)) {
        void supabase.auth.signOut().catch(() => {});
        setState({ status: 'signedOut' });
        return;
      }
      logError(e, 'session.getSession');
      // Network-classified failure: never downgrade a session the offline
      // boot already committed — that would kick a working offline user to
      // the login screen they can't pass without a network.
      if (!committedOffline) setState({ status: 'signedOut' });
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (cancelled) return;
      const nextUserId = session?.user?.id ?? null;
      // Token expiry → sign out so AuthGate routes to /login instead of
      // leaving the user on a stale screen with a dead session.
      if (event === 'TOKEN_REFRESHED' && !session) {
        epoch++;
        setState({ status: 'signedOut' });
        return;
      }
      if (event === 'SIGNED_OUT' || (lastUserId && nextUserId && nextUserId !== lastUserId)) {
        void purgeUserScopedStorage().catch((e) => logError(e, 'session.purgeUserScopedStorage'));
        // Signed storage URLs are bearer tokens — drop the in-memory memo so
        // a second account can't reuse the previous user's still-valid URLs.
        purgeSignedUrlMemo();
        // Drop every cached query - without this, a second account signing in
        // on the same device briefly sees the previous user's projects/
        // inspections from React Query's in-memory cache before the warming
        // prefetch lands.
        queryClient.clear();
        // New identity (or none): the per-session commit/warm markers belong
        // to the previous user.
        committedUserId = null;
        lastWarmedUserId = null;
      }
      lastUserId = nextUserId;
      if (session) {
        try {
          void AsyncStorage.setItem(EMAIL_STORAGE_KEY, session.user.email ?? '').catch(() => {});
        } catch {
          // Storage failure shouldn't block auth
        }
        // Boot dedupe: INITIAL_SESSION duplicates the getSession() boot path
        // on every launch — skip it when that path already loaded this user.
        if (event === 'INITIAL_SESSION') {
          if (bootLoadedUserId === session.user.id) return;
          bootLoadedUserId = session.user.id;
        }
        // Only a real login can hit the JWT-propagation race, so only
        // SIGNED_IN forces the warm-up past staleTime (see safeLoadUser).
        void safeLoadUser(session, { forceWarm: event === 'SIGNED_IN' });
      } else {
        epoch++;
        setState({ status: 'signedOut' });
      }
    });

    return () => {
      cancelled = true;
      clearTimeout(offlineBootTimer);
      sub.subscription.unsubscribe();
    };
  }, []);

  const api = useMemo<SessionCtx>(
    () => ({
      state,
      signIn: async (email, password) => {
        assertAuthAvailable();
        await resumeDeletedAccountCleanup();
        await supabase.auth.startAutoRefresh();
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (!error) return;
        // Supabase deliberately returns the same "Invalid login credentials"
        // string for both "email not found" and "wrong password" to prevent
        // user enumeration. The login screen wants distinct UX, so we probe
        // email_exists() and re-throw a tagged error the UI can discriminate
        // (see lib/errorMap.ts: isAccountNotFoundError / isWrongPasswordError).
        const lower = (error.message ?? '').toLowerCase();
        if (lower.includes('invalid login credentials') || lower.includes('invalid credentials')) {
          try {
            const { data } = await supabase.rpc('email_exists', { p_email: email });
            if (data === false) throw new Error('AccountNotFound');
            throw new Error('WrongPassword');
          } catch (e) {
            // If the RPC itself fails (network / not deployed yet), fall back
            // to the original error message - better generic-but-correct than
            // wrongly claiming "wrong password" when we can't actually tell.
            if (e instanceof Error && (e.message === 'AccountNotFound' || e.message === 'WrongPassword')) {
              throw e;
            }
            throw error;
          }
        }
        throw error;
      },
      signInWithGoogle: async () => {
        assertAuthAvailable();
        await resumeDeletedAccountCleanup();
        await supabase.auth.startAutoRefresh();
        const redirectUrl = Linking.createURL('auth/callback');
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: redirectUrl, skipBrowserRedirect: true },
        });
        if (error) throw error;
        if (!data.url) throw new Error('No OAuth URL returned');
        const result = await WebBrowser.openAuthSessionAsync(data.url, redirectUrl);
        if (result.type === 'success') {
          assertAuthAvailable();
          const { error: sessionError } = await supabase.auth.exchangeCodeForSession(result.url);
          if (sessionError) throw sessionError;
        } else if (result.type !== 'dismiss') {
          throw new Error('Google sign-in failed');
        }
      },
      signInWithApple: async () => {
        await resumeDeletedAccountCleanup();
        // Replay-protection nonce: Apple signs the SHA-256 hash, Supabase
        // verifies the raw value against the token's nonce claim.
        const rawNonce = Crypto.randomUUID();
        const hashedNonce = await Crypto.digestStringAsync(
          Crypto.CryptoDigestAlgorithm.SHA256,
          rawNonce,
        );
        let credential: AppleAuthentication.AppleAuthenticationCredential;
        try {
          credential = await AppleAuthentication.signInAsync({
            requestedScopes: [
              AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
              AppleAuthentication.AppleAuthenticationScope.EMAIL,
            ],
            nonce: hashedNonce,
          });
        } catch (e) {
          // User dismissed the native sheet - not an error.
          if ((e as { code?: string })?.code === 'ERR_REQUEST_CANCELED') return;
          throw e;
        }
        if (!credential.identityToken) throw new Error('No identity token');
        const { data, error } = await supabase.auth.signInWithIdToken({
          provider: 'apple',
          token: credential.identityToken,
          nonce: rawNonce,
        });
        if (error) throw error;

        // Apple returns fullName ONLY on the very first authorization. The
        // handle_new_user trigger has already inserted the users row with
        // empty names (no metadata at insert time), so patch both the row
        // and the auth metadata now - best-effort, never block sign-in.
        const firstName = credential.fullName?.givenName?.trim() ?? '';
        const lastName = credential.fullName?.familyName?.trim() ?? '';
        if ((firstName || lastName) && data.user) {
          const patch: Record<string, string> = {};
          if (firstName) patch.first_name = firstName;
          if (lastName) patch.last_name = lastName;
          await supabase.auth.updateUser({ data: patch }).catch(() => {});
          const { error: nameError } = await supabase
            .from('users')
            .update(patch)
            .eq('id', data.user.id);
          if (nameError) logError(nameError, 'session.signInWithApple.persistName');
          // The SIGNED_IN listener may have fetched the row before the patch
          // landed - re-read so the UI shows the name immediately.
          if (data.session) await loadUser(data.session).catch(() => {});
        }
      },
      register: async ({ email, password, firstName, lastName }) => {
        assertAuthAvailable();
        await resumeDeletedAccountCleanup();
        await supabase.auth.startAutoRefresh();
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { first_name: firstName, last_name: lastName },
            emailRedirectTo: Linking.createURL('/verify-email'),
          },
        });
        if (error) throw error;
        // Supabase's no-enumeration default: when "Confirm email" is on and the
        // email is already registered, signUp returns success with a user that
        // has an EMPTY identities array (no auth methods linked) instead of an
        // error. Translate that into a real "User already registered" error so
        // the UI can show the right message (isEmailTakenError in errorMap).
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          throw new Error('User already registered');
        }
        if (!data.session) {
          return { needsEmailVerification: true };
        }
        return { needsEmailVerification: false };
      },
      verifySignupOtp: async (email, token) => {
        assertAuthAvailable();
        await resumeDeletedAccountCleanup();
        const { error } = await supabase.auth.verifyOtp({
          email: email.trim(),
          token: token.trim(),
          type: 'signup',
        });
        if (error) throw error;
      },
      resendSignupOtp: async email => {
        assertAuthAvailable();
        const { error } = await supabase.auth.resend({
          type: 'signup',
          email: email.trim(),
          options: { emailRedirectTo: Linking.createURL('/verify-email') },
        });
        if (error) throw error;
      },
      signOut: async () => {
        await supabase.auth.signOut();
        await AsyncStorage.removeItem(EMAIL_STORAGE_KEY).catch(() => {});
      },
      resetPassword: async email => {
        const redirectTo = Linking.createURL('/reset');
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
        if (error) throw error;
      },
      emailExists: async email => {
        const trimmed = email.trim();
        if (!trimmed) return false;
        const { data, error } = await supabase.rpc('email_exists', { p_email: trimmed });
        if (error) throw error;
        return data === true;
      },
      refreshUser: async () => {
        const { data } = await supabase.auth.getSession();
        if (data.session) await loadUser(data.session);
      },
      acceptTerms: async version => {
        if (state.status !== 'signedIn') throw new Error('Not signed in');
        const authUser = state.session.user;
        const meta = (authUser.user_metadata ?? {}) as Record<string, unknown>;
        // If the row exists, just patch the TC columns - do NOT overwrite
        // first_name / last_name with blanks. Upsert would happily clobber
        // existing NOT NULL names when we only know empty fallbacks.
        if (state.user) {
          const { error } = await supabase
            .from('users')
            .update({
              tc_accepted_version: version,
              tc_accepted_at: new Date().toISOString(),
            })
            .eq('id', authUser.id);
          if (error) throw error;
        } else {
          // Row missing (trigger didn't run). Best-effort insert with whatever
          // names we can recover from auth metadata. Fall back to the email
          // local-part so NOT NULL columns always get a non-empty value.
          const emailLocal = (authUser.email ?? '').split('@')[0] || 'user';
          const firstName = (meta.first_name as string) || emailLocal;
          const lastName = (meta.last_name as string) || '';
          const { error } = await supabase.from('users').insert({
            id: authUser.id,
            email: authUser.email ?? '',
            first_name: firstName,
            last_name: lastName,
            tc_accepted_version: version,
            tc_accepted_at: new Date().toISOString(),
          });
          if (error) throw error;
        }
        await loadUser(state.session);
      },
    }),
    [state],
  );

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useSession() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}
