import { supabase } from './supabase';

/** Call checkout endpoints with the current user's JWT; never accept a URL token. */
export async function checkoutRequest<T>(name: string, body: object, anonymous = false): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!anonymous && !session) throw new Error('გთხოვთ, შეხვიდეთ სისტემაში.');
  const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${name}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
      ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}) },
    body: JSON.stringify(body), signal: AbortSignal.timeout(25000),
  });
  const data = await res.json();
  if (res.status === 409 && data.error === 'price_changed') throw new Error('პაკეტის ფასი შეიცვალა. განაახლეთ გვერდი და გადაამოწმეთ ახალი ფასი.');
  if (!res.ok) throw new Error('მოთხოვნა ვერ შესრულდა. სცადეთ თავიდან.');
  return data as T;
}

const exchanges = new Map<string, Promise<void>>();
/** Deduplicate React StrictMode effects. The server consumes the code only once. */
export function redeemCheckout(code: string): Promise<void> {
  const existing = exchanges.get(code);
  if (existing) return existing;
  const exchange = (async () => {
    const { token_hash, user_id } = await checkoutRequest<{ token_hash: string; user_id: string }>('redeem-checkout-session', { code }, true);
    const { data, error } = await supabase.auth.verifyOtp({ token_hash, type: 'magiclink' });
    if (error || data.user?.id !== user_id) throw new Error('სესიის ვადა გავიდა. დაბრუნდით Hubble აპში და სცადეთ ხელახლა.');
  })();
  exchanges.set(code, exchange);
  // The code itself expires after 2 minutes. Do not keep it in browser storage.
  setTimeout(() => exchanges.delete(code), 120000);
  return exchange;
}

export function appPaymentReturn(order: string | null, success: boolean) {
  return `sarke2://payment/${success ? 'success' : 'fail'}${order ? `?order=${encodeURIComponent(order)}` : ''}`;
}
