import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { eraseAccount, type FileTarget } from './erase.ts';

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const jwt = req.headers.get('Authorization')?.replace(/^Bearer /i, '');
  if (!jwt) return json({ error: 'Authentication required' }, 401);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await db.auth.getUser(jwt);
  if (error || !data.user) return json({ error: 'Invalid session' }, 401);
  // Body deliberately ignored: only the verified caller can be erased.
  const uid = data.user.id;
  // The principal administrator must step up before erasing their own identity.
  // No other user or support operator can submit a target account ID here.
  const membership = await db.from('support_staff').select('role').eq('id', uid).maybeSingle();
  if (membership.error) return json({ error: 'Account protection unavailable' }, 503);
  if (membership.data?.role === 'owner') {
    const caller = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${jwt}` } },
    });
    const assurance = await caller.rpc('support_is_staff');
    if (assurance.error || assurance.data !== true) return json({ error: 'მთავარი ადმინისტრატორის ანგარიშის წაშლას ორფაქტორიანი დადასტურება სჭირდება.' }, 403);
  }
  const checked = async (query: PromiseLike<{ error: unknown }>) => {
    const result = await query;
    if (result.error) throw new Error('Account cleanup failed');
  };
  try {
    await eraseAccount({
      prepare: () => checked(db.rpc('prepare_account_deletion', { p_user_id: uid })),
      nextFiles: async () => {
        const { data: files, error: fileError } = await db.from('account_deletion_files')
          .select('bucket_id,object_name').eq('user_id', uid).order('bucket_id').order('object_name').limit(100);
        if (fileError) throw new Error('Manifest read failed');
        return files as FileTarget[];
      },
      removeFiles: (bucket, names) => checked(db.storage.from(bucket).remove(names)),
      acknowledge: files => checked(db.rpc('ack_account_deletion_files', {
        p_user_id: uid, p_bucket: files[0].bucket_id, p_names: files.map(f => f.object_name),
      })),
      finish: () => checked(db.rpc('finish_account_deletion', { p_user_id: uid })),
    }, Date.now() + 100_000);
    return json({ ok: true });
  } catch {
    // No names, emails, tokens, filenames or deletion archive in logs/responses.
    return json({ code: 'deletion_incomplete', error: 'წაშლა ჯერ არ დასრულებულა. გთხოვთ, კვლავ დააჭიროთ ანგარიშის წაშლას — პროცესი გაგრძელდება.' }, 503);
  }
});
