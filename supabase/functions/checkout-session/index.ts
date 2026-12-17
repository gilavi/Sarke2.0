import { admin, authenticated, cors, digest, json } from '../_shared/activationServer.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  try {
    const db = admin();
    const user = await authenticated(req, db);
    if (!user?.email) return json({ error: 'unauthorized' }, 401);
    const { count, error } = await db.from('checkout_handoffs').select('code_hash', { head: true, count: 'exact' }).eq('user_id', user.id).gte('created_at', new Date(Date.now() - 60000).toISOString());
    if (error) throw error;
    if ((count ?? 0) >= 5) return json({ error: 'too_many_attempts' }, 429);
    const code = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
    const saved = await db.from('checkout_handoffs').insert({ code_hash: await digest(code), user_id: user.id });
    if (saved.error) throw saved.error;
    await db.from('checkout_handoffs').delete().lt('expires_at', new Date().toISOString());
    return json({ url: `https://hubble.ge/app/#/subscribe?mobile=1&code=${code}` });
  } catch {
    return json({ error: 'checkout_unavailable' }, 503);
  }
});
