import { admin, cors, digest, json } from '../_shared/activationServer.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  try {
    const { code } = await req.json();
    if (typeof code !== 'string' || !/^[a-f0-9]{64}$/.test(code)) return json({ error: 'invalid_code' }, 400);
    const db = admin();
    const { data: userId, error } = await db.rpc('redeem_checkout_handoff', { p_hash: await digest(code) });
    if (error) throw error;
    if (!userId) return json({ error: 'expired_code' }, 410);
    const user = await db.auth.admin.getUserById(userId);
    if (user.error || !user.data.user.email) return json({ error: 'invalid_user' }, 401);
    // No email is sent. Permanent session tokens are never placed in URLs.
    const link = await db.auth.admin.generateLink({ type: 'magiclink', email: user.data.user.email });
    if (link.error) throw link.error;
    return json({ token_hash: link.data.properties.hashed_token, user_id: userId });
  } catch {
    return json({ error: 'handoff_unavailable' }, 503);
  }
});
