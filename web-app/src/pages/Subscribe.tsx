import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { appPaymentReturn, checkoutRequest, redeemCheckout } from '@/lib/checkout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AuthLayout } from './auth/AuthLayout';
import offer from '@root/supabase/functions/_shared/activation-price.json';

const ACTIVATION_PRICE_TETRI = offer.amount_tetri;
const ACTIVATION_PRICE_LABEL = (ACTIVATION_PRICE_TETRI / 100).toFixed(2);

export default function Subscribe() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [entry] = useState(() => ({ code: params.get('code'), mobile: params.get('mobile') === '1', unsafe: params.has('at') || params.has('rt') }));
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const running = useRef(false);
  const [lifetime, setLifetime] = useState(false);
  useEffect(() => {
    let cancelled = false;
    // Scrub one-time/legacy tokens before any navigation or third-party request.
    if (entry.code || entry.unsafe) window.history.replaceState(null, '', `${window.location.pathname}#/subscribe${entry.mobile ? '?mobile=1' : ''}`);
    (async () => {
      if (entry.unsafe) throw new Error('სესიის ვადა გავიდა. დაბრუნდით Hubble აპში და სცადეთ ხელახლა.');
      if (entry.code) await redeemCheckout(entry.code);
      const { data: { session } } = await supabase.auth.getSession();
      if (cancelled) return;
      if (!session) { navigate('/login', { replace: true, state: { from: '/subscribe' } }); return; }
      const entitlement = await supabase.from('users').select('subscription_lifetime').eq('id', session.user.id).single();
      if (entitlement.error) throw entitlement.error;
      if (cancelled) return;
      setLifetime(entitlement.data.subscription_lifetime); setEmail(session.user?.email ?? ''); setReady(true);
    })().catch(e => { if (!cancelled) setError(e instanceof Error ? e.message : 'ავტორიზაცია ვერ მოხერხდა.'); });
    return () => { cancelled = true; };
  }, [entry, navigate]);
  const pay = async () => {
    if (running.current) return;
    running.current = true; setBusy(true); setError('');
    try {
      const data = await checkoutRequest<{ redirect_url: string }>('create-activation-order', { mobile: entry.mobile, expected_amount_tetri: ACTIVATION_PRICE_TETRI });
      const url = new URL(data.redirect_url);
      if (url.protocol !== 'https:' || !url.hostname.endsWith('.bog.ge')) throw new Error('გადახდის გვერდი მიუწვდომელია.');
      window.location.assign(url.href);
    } catch (e) { setError(e instanceof Error ? e.message : 'გადახდა ვერ მოხერხდა.'); }
    finally { running.current = false; setBusy(false); }
  };
  return <AuthLayout><Card><CardHeader><CardTitle>პროფილის აქტივაცია</CardTitle></CardHeader>
    <CardContent className="space-y-5">
      <h2 className="text-2xl font-bold">Hubble Pro</h2>
      <p>{email}</p>
      {lifetime ? <p className="text-xl font-bold">მუდმივი სრული წვდომა უკვე აქტიურია. გადახდა არ გჭირდება.</p> : <>
      <p className="text-4xl font-bold">₾{ACTIVATION_PRICE_LABEL}</p>
      <p>სრული წვდომა — 30 კალენდარული დღე</p>
      <ul className="space-y-2"><li>შეუზღუდავი PDF გენერაცია</li><li>ყველა შაბლონი და ფუნქცია</li><li>ისტორია და არქივი</li></ul>
      <p className="text-sm">ერთჯერადი გადახდა. პაკეტი ავტომატურად არ განახლდება და თანხა ავტომატურად არ ჩამოგეჭრებათ.</p>
      </>}
      {error && <p role="alert" className="text-red-600">{error}</p>}
      {!ready && !error && <p role="status">ავტორიზაცია მოწმდება…</p>}
      {!lifetime && <Button className="w-full bg-[#E6F25A] text-[#17181A] hover:bg-[#d4e140]" disabled={!ready || busy} onClick={pay}>
        {busy ? 'გადახდის გვერდი იხსნება…' : `გადახდა ₾${ACTIVATION_PRICE_LABEL}`}
      </Button>}
      {entry.mobile && <Button variant="outline" className="w-full" onClick={() => window.location.assign(appPaymentReturn(null, false))}>აპლიკაციაში დაბრუნება</Button>}
    </CardContent></Card></AuthLayout>;
}
