import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { accountAction, AccountError } from './core.ts';

const headers = { 'Access-Control-Allow-Origin': 'https://hubble.ge',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
const redirectTo = 'https://hubble.ge/app/recovery.html';
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') return json({ code: 'method_not_allowed' }, 405);
  const jwt = req.headers.get('Authorization')?.replace(/^Bearer /i, '');
  if (!jwt) return json({ code: 'owner_required' }, 401);
  let body: unknown;
  try { const text = await req.text(); if (text.length > 4096) throw new Error(); body = JSON.parse(text); }
  catch { return json({ code: 'invalid_input' }, 400); }
  const url = Deno.env.get('SUPABASE_URL')!;
  const auth = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { auth, global: { headers: { Authorization: `Bearer ${jwt}` } } });
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth });
  const result = await accountAction(body, {
    authorize: async () => { const r = await caller.rpc('console_is_admin'); return !r.error && r.data === true; },
    prepare: async input => {
      const r = await caller.rpc('admin_prepare_account_action', { p_user: input.userId, p_action: input.action, p_expected_email: input.expectedEmail });
      if (r.error) {
        const code = r.error.code;
        throw new AccountError(code === '42501' ? 'protected_or_forbidden' : code === '40001' ? 'stale_account' : code === 'P0001' ? 'rate_limited' : 'account_unavailable', code === '42501' ? 403 : code === 'P0001' ? 429 : 409);
      }
      return r.data;
    },
    edit: async input => {
      // One Auth transaction; database trigger mirrors names/email into public.users.
      const attributes: { user_metadata: { first_name: string; last_name: string }; email?: string } = {
        user_metadata: { first_name: input.firstName!, last_name: input.lastName! },
      };
      if (input.email !== input.expectedEmail.toLowerCase()) attributes.email = input.email;
      const r = await admin.auth.admin.updateUserById(input.userId, attributes);
      if (r.error) throw new AccountError(r.error.code === 'email_exists' || r.error.code === 'email_address_not_authorized' ? 'email_unavailable' : 'update_failed', 409);
    },
    recover: async email => {
      // Implicit email recovery works in the customer's browser, not the administrator's PKCE session.
      const r = await admin.auth.resetPasswordForEmail(email, { redirectTo });
      if (r.error) throw new AccountError(r.error.status === 429 ? 'rate_limited' : 'delivery_failed', r.error.status === 429 ? 429 : 503);
    },
    finish: async (id, success) => {
      const r = await admin.from('admin_account_actions').update({ status: success ? 'succeeded' : 'failed', completed_at: new Date().toISOString() }).eq('id', id);
      if (r.error) throw new AccountError('status_unconfirmed', 503);
    },
  });
  return json(result.body, result.status);
});
