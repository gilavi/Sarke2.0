import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { verifiedReceipt } from './activation.ts';

export const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
export const admin = () => createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
export async function authenticated(req: Request, db: ReturnType<typeof admin>) {
  const jwt = req.headers.get('Authorization')?.replace(/^Bearer /i, '');
  if (!jwt) return null;
  const { data, error } = await db.auth.getUser(jwt);
  return error ? null : data.user;
}
export async function digest(code: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}
const sandbox = Deno.env.get('BOG_ENV') !== 'production';
export const bogBase = sandbox ? 'https://api-sandbox.bog.ge' : 'https://api.bog.ge';
export async function bogToken() {
  const host = sandbox ? 'oauth2-sandbox.bog.ge' : 'oauth2.bog.ge';
  const res = await fetch(`https://${host}/auth/realms/bog/protocol/openid-connect/token`, {
    method: 'POST', headers: { Authorization: `Basic ${btoa(`${Deno.env.get('BOG_CLIENT_ID')}:${Deno.env.get('BOG_CLIENT_SECRET')}`)}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials', signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Bank authentication failed (${res.status})`);
  return (await res.json()).access_token as string;
}
export async function reconcile(db: ReturnType<typeof admin>, order: any) {
  if (!order.bog_order_id) return { status: order.status, active_until: order.active_until };
  const res = await fetch(`${bogBase}/payments/v1/receipt/${encodeURIComponent(order.bog_order_id)}`, {
    headers: { Authorization: `Bearer ${await bogToken()}` }, signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Bank verification failed (${res.status})`);
  const verified = verifiedReceipt(await res.json(), order);
  const { data, error } = await db.rpc('settle_activation_order', {
    p_id: order.id, p_bog_id: order.bog_order_id, p_status: verified.status,
    p_amount_tetri: verified.amountTetri, p_currency: verified.currency,
  });
  if (error) throw error;
  return data;
}
