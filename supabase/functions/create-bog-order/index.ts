import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { ACTIVATION_PRICE_TETRI, ACTIVATION_PRICE_GEL } from '../_shared/activation.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

const isSandbox = Deno.env.get('BOG_ENV') !== 'production';
const BOG_OAUTH_URL = isSandbox
  ? 'https://oauth2-sandbox.bog.ge/auth/realms/bog/protocol/openid-connect/token'
  : 'https://oauth2.bog.ge/auth/realms/bog/protocol/openid-connect/token';
const BOG_ORDERS_URL = isSandbox
  ? 'https://api-sandbox.bog.ge/payments/v1/ecommerce/orders'
  : 'https://api.bog.ge/payments/v1/ecommerce/orders';

// Deep-link scheme for the payment success/fail redirects. Defaults to the prod
// app scheme; the staging project overrides via APP_SCHEME=sarke2staging so
// staging payments deep-link back into the staging app instead of prod.
const APP_SCHEME = Deno.env.get('APP_SCHEME') ?? 'sarke2';

async function getBogToken(): Promise<string> {
  const clientId = Deno.env.get('BOG_CLIENT_ID')!;
  const clientSecret = Deno.env.get('BOG_CLIENT_SECRET')!;
  const credentials = btoa(`${clientId}:${clientSecret}`);

  const res = await fetch(
    BOG_OAUTH_URL,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    },
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`BOG token error ${res.status}: ${text}`);
  }

  const data = await res.json();
  return data.access_token as string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const jwt = req.headers.get('Authorization')?.replace('Bearer ', '');
    if (!jwt) return json({ error: 'unauthorized' }, 401);

    const { data: { user }, error: authError } = await supabase.auth.getUser(jwt);
    if (authError || !user) return json({ error: 'unauthorized' }, 401);
    const entitlement = await supabase.from('users').select('subscription_lifetime').eq('id', user.id).single();
    if (entitlement.error) throw entitlement.error;
    if (entitlement.data.subscription_lifetime) return json({ error: 'ამ ანგარიშს უკვე აქვს მუდმივი სრული წვდომა.' }, 409);

    // Optional client-supplied redirect URLs (web flow). Mobile callers send no
    // body and fall back to the sarke2:// deep links below.
    let body: { success_url?: string; fail_url?: string; expected_amount_tetri?: number } = {};
    try { body = await req.json(); } catch { /* no body - mobile path */ }
    if (body.expected_amount_tetri !== ACTIVATION_PRICE_TETRI) return json({ error: 'price_changed', amount_tetri: ACTIVATION_PRICE_TETRI, currency: 'GEL', checkout_url: 'https://hubble.ge/app/#/subscribe' }, 409);

    // github.io kept alongside hubble.ge: shipped mobile builds still open the
    // old URL, which 301s to the hubble.ge CNAME.
    // Defaults reproduce the prod allow-list exactly (a prod redeploy is a
    // no-op). The staging project overrides via APP_SCHEME and, optionally, a
    // comma-separated BOG_REDIRECT_ALLOWLIST secret.
    const ALLOWED_PREFIXES = (
      Deno.env.get('BOG_REDIRECT_ALLOWLIST') ??
      `${APP_SCHEME}://,https://hubble.ge/,https://gilavi.github.io/Sarke2.0/`
    )
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    const isAllowed = (u: string) => ALLOWED_PREFIXES.some((p) => u.startsWith(p));

    const successUrl = body.success_url ?? `${APP_SCHEME}://payment/success`;
    const failUrl = body.fail_url ?? `${APP_SCHEME}://payment/fail`;
    if (!isAllowed(successUrl) || !isAllowed(failUrl)) {
      return json({ error: 'invalid redirect url' }, 400);
    }

    const token = await getBogToken();
    const callbackUrl = Deno.env.get('BOG_CALLBACK_URL')!;

    const orderRes = await fetch(BOG_ORDERS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Accept-Language': 'ka',
      },
      body: JSON.stringify({
        callback_url: callbackUrl,
        external_order_id: user.id,
        purchase_units: {
          currency: 'GEL',
          total_amount: ACTIVATION_PRICE_GEL,
          basket: [
            {
              quantity: 1,
              unit_price: ACTIVATION_PRICE_GEL,
              product_id: 'sarke_pro_monthly',
              description: 'Hubble Pro - ყოველთვიური გამოწერა',
            },
          ],
        },
        redirect_urls: {
          success: successUrl,
          fail: failUrl,
        },
        // TODO: enable card saving for auto-renewal when BOG approves recurring payments
        // save_payment_method: true,
      }),
    });

    if (!orderRes.ok) {
      const text = await orderRes.text();
      throw new Error(`BOG order error ${orderRes.status}: ${text}`);
    }

    const order = await orderRes.json();

    return json({
      order_id: order.id,
      redirect_url: order.redirect_url ?? order._links?.redirect?.href,
    });
  } catch (e) {
    console.error('create-bog-order error:', e);
    return json({ error: String(e) }, 500);
  }
});
