import { createClient } from '@supabase/supabase-js';
// Staff credentials never share the customer's persistent localStorage session.
export const consoleClient = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, {
  auth: { storage: window.sessionStorage, storageKey: 'hubble-console-auth', persistSession: true,
    autoRefreshToken: true, detectSessionInUrl: false, flowType: 'pkce' },
});
