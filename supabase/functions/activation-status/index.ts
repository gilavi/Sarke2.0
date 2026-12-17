import { admin, authenticated, cors, json, reconcile } from '../_shared/activationServer.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  try {
    const db = admin();
    const user = await authenticated(req, db);
    if (!user) return json({ error: 'unauthorized' }, 401);
    const { order } = await req.json();
    if (typeof order !== 'string' || !/^[\da-f-]{36}$/i.test(order)) return json({ error: 'invalid_order' }, 400);
    const { data, error } = await db.from('activation_orders').select().eq('id', order).eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    if (!data) return json({ error: 'not_found' }, 404);
    if (data.status !== 'pending') return json({ status: data.status, active_until: data.active_until });
    return json(await reconcile(db, data));
  } catch {
    return json({ error: 'verification_unavailable' }, 503);
  }
});
