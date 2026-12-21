import { admin, authenticated, bogBase, bogToken, cors, json } from '../_shared/activationServer.ts';
import { ACTIVATION_PRICE_TETRI } from '../_shared/activation.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  try {
    const db = admin();
    const user = await authenticated(req, db);
    if (!user) return json({ error: 'unauthorized' }, 401);
    const entitlement = await db.from('users').select('subscription_lifetime').eq('id', user.id).single();
    if (entitlement.error) throw entitlement.error;
    if (entitlement.data.subscription_lifetime) return json({ error: 'ამ ანგარიშს უკვე აქვს მუდმივი სრული წვდომა.' }, 409);
    const body = await req.json().catch(() => ({}));
    // A cached checkout must show the new price before it can create an order.
    if (body.expected_amount_tetri !== ACTIVATION_PRICE_TETRI) return json({ error: 'price_changed', amount_tetri: ACTIVATION_PRICE_TETRI, currency: 'GEL' }, 409);
    const { count, error: rateError } = await db.from('activation_orders').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', new Date(Date.now() - 60000).toISOString());
    if (rateError) throw rateError;
    if ((count ?? 0) >= 5) return json({ error: 'too_many_attempts' }, 429);
    const { data: purchase, error } = await db.from('activation_orders').insert({ user_id: user.id, amount_tetri: ACTIVATION_PRICE_TETRI, currency: 'GEL' }).select().single();
    if (error) throw error;
    const amount = purchase.amount_tetri / 100;
    // Fixed trusted return URLs; callers cannot choose arbitrary destinations.
    const query = new URLSearchParams({ order: purchase.id, ...(body.mobile === true ? { mobile: '1' } : {}) });
    const returnUrl = 'https://hubble.ge/app/#/subscribe';
    const res = await fetch(`${bogBase}/payments/v1/ecommerce/orders`, {
      method: 'POST', headers: { Authorization: `Bearer ${await bogToken()}`, 'Content-Type': 'application/json', 'Accept-Language': 'ka', 'Idempotency-Key': purchase.id },
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({
        callback_url: `${Deno.env.get('SUPABASE_URL')}/functions/v1/activation-callback`,
        external_order_id: purchase.id,
        purchase_units: { currency: purchase.currency, total_amount: amount, basket: [{ quantity: 1, unit_price: amount, product_id: 'hubble_30_days', description: 'Hubble — 30 დღე' }] },
        redirect_urls: { success: `${returnUrl}/success?${query}`, fail: `${returnUrl}/fail?${query}` },
      }),
    });
    if (!res.ok) throw new Error(`Bank order failed (${res.status})`);
    const order = await res.json();
    const redirect = order._links?.redirect?.href ?? order.redirect_url;
    const url = new URL(redirect);
    if (url.protocol !== 'https:' || !(url.hostname === 'bog.ge' || url.hostname.endsWith('.bog.ge'))) throw new Error('Invalid bank redirect');
    const saved = await db.from('activation_orders').update({ bog_order_id: order.id }).eq('id', purchase.id);
    if (saved.error) throw saved.error;
    return json({ order_id: purchase.id, redirect_url: redirect, amount, currency: purchase.currency, days: 30 });
  } catch (error) {
    console.error('Create payment failed:', error instanceof Error ? error.message : 'database error');
    return json({ error: 'payment_unavailable' }, 503);
  }
});
