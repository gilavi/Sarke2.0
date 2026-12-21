import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/supabase', () => ({ supabase: { auth: { getSession: vi.fn(async () => ({data:{session:{access_token:'test'}}})) } } }));
import { checkoutRequest } from '@/lib/checkout';
afterEach(() => vi.unstubAllGlobals());
describe('checkout price acknowledgement', () => {
  it('tells a cached checkout to refresh instead of silently changing its price', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({error:'price_changed',amount_tetri:2499,currency:'GEL'}),{status:409})));
    await expect(checkoutRequest('create-activation-order',{expected_amount_tetri:50})).rejects.toThrow('პაკეტის ფასი შეიცვალა');
  });
  it('sends the displayed price in tetri without converting it to a bank charge', async () => {
    const fetcher=vi.fn(async () => new Response(JSON.stringify({amount:24.99,currency:'GEL'}),{status:200}));
    vi.stubGlobal('fetch',fetcher);
    await checkoutRequest('create-activation-order',{expected_amount_tetri:2499,mobile:true});
    expect(JSON.parse((fetcher.mock.calls[0] as unknown as [string,RequestInit])[1].body as string)).toEqual({expected_amount_tetri:2499,mobile:true});
  });
});
