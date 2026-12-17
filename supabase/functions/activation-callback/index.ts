import { admin, json, reconcile } from '../_shared/activationServer.ts';

// No client JWT: fetch the bank receipt with server credentials before any grant.
Deno.serve(async req => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  try {
    const body = await req.json();
    const bankId = body.body?.order_id ?? body.body?.id ?? body.order_id ?? body.id;
    if (typeof bankId !== 'string' || bankId.length > 100) return json({ error: 'invalid_order' }, 400);
    const db = admin();
    const { data, error } = await db.from('activation_orders').select().eq('bog_order_id', bankId).maybeSingle();
    if (error) throw error;
    // Callback can precede the order response; ask the bank to retry.
    if (!data) return json({ error: 'order_not_ready' }, 503);
    return json(await reconcile(db, data));
  } catch {
    return json({ error: 'verification_unavailable' }, 503);
  }
});
