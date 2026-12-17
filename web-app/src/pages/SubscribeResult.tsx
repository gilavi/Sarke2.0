import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { appPaymentReturn, checkoutRequest } from '@/lib/checkout';
import { accountKeys } from '@/app/queryKeys';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AuthLayout } from './auth/AuthLayout';

export default function SubscribeResult() {
  const [params] = useSearchParams();
  const order = params.get('order');
  const mobile = params.get('mobile') === '1';
  const [status, setStatus] = useState<'checking' | 'success' | 'failed'>('checking');
  const [retry, setRetry] = useState(0);
  const returned = useRef(false);
  const qc = useQueryClient();
  const navigate = useNavigate();
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus('checking');
      let verified = false;
      if (order && /^[\da-f-]{36}$/i.test(order)) {
        for (let attempt = 0; attempt < 10 && !cancelled; attempt++) {
          try {
            const result = await checkoutRequest<{ status: string }>('activation-status', { order });
            if (result.status === 'success') { verified = true; break; }
            if (['failed', 'refunded'].includes(result.status)) break;
          } catch { /* A late callback/network retry must not be treated as success. */ }
          await new Promise(resolve => setTimeout(resolve, 3000));
        }
      }
      if (cancelled) return;
      setStatus(verified ? 'success' : 'failed');
      void qc.invalidateQueries({ queryKey: accountKeys.pdfUsage() });
      void qc.invalidateQueries({ queryKey: accountKeys.paymentHistory() });
      if (mobile && !returned.current) {
        returned.current = true;
        window.location.assign(appPaymentReturn(order, verified));
      }
    })();
    return () => { cancelled = true; };
  }, [order, mobile, qc, retry]);
  return <AuthLayout><Card><CardHeader><CardTitle>
    {status === 'checking' ? 'აქტივაცია მოწმდება…' : status === 'success' ? 'პროფილი გააქტიურდა' : 'პროფილის აქტივაცია ვერ მოხერხდა, სცადეთ თავიდან.'}
  </CardTitle></CardHeader><CardContent className="space-y-4">
    {status === 'success' && <p>გადახდა დადასტურებულია. პაკეტი აქტიურია 30 დღით.</p>}
    {status === 'failed' && <><p>თუ თანხა ჩამოგეჭრათ, ხელახლა გადახდამდე გადაამოწმეთ აქტივაცია.</p><Button onClick={() => setRetry(n => n + 1)}>ხელახლა შემოწმება</Button></>}
    {mobile ? <Button onClick={() => window.location.assign(appPaymentReturn(order, status === 'success'))}>აპლიკაციაში დაბრუნება</Button>
      : <Button onClick={() => navigate('/account')}>ანგარიშის ნახვა</Button>}
  </CardContent></Card></AuthLayout>;
}
