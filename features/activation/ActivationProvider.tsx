import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { openAuthSessionAsync } from 'expo-web-browser';
import { usePdfUsage } from '../../lib/usePdfUsage';
import { useSession } from '../../lib/session';
import { supabase } from '../../lib/supabase';
import { activePackage } from './policy';
import { ActivationModal } from './ActivationModal';

type Access = {
  locked: boolean; loading: boolean; active: boolean; expiresAt: string | null;
  lifetime: boolean;
  prompt: () => void; fail: () => void; checkout: () => Promise<void>;
  refresh: () => Promise<unknown>; guard: (action: () => void) => void;
};
const Context = createContext<Access | null>(null);

export function ActivationProvider({ children }: { children: ReactNode }) {
  const { state } = useSession();
  const usage = usePdfUsage();
  const [now, setNow] = useState(Date.now);
  const [modal, setModal] = useState<'activate' | 'failed' | null>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const signedIn = state.status === 'signedIn';
  const active = activePackage(usage.data?.status, usage.data?.expiresAt, now);
  const locked = Platform.OS === 'android' && signedIn && !active;
  const refresh = useCallback(async () => { setNow(Date.now()); return usage.refetch(); }, [usage.refetch]);
  useEffect(() => {
    if (Platform.OS !== 'android' || !signedIn) return;
    const timer = setInterval(() => setNow(Date.now()), 10000);
    const listener = AppState.addEventListener('change', next => { if (next === 'active') void refresh(); });
    return () => { clearInterval(timer); listener.remove(); };
  }, [signedIn, refresh]);
  useEffect(() => { setModal(null); }, [signedIn]);
  useEffect(() => { if (active) setModal(null); }, [active]);
  const prompt = useCallback(() => setModal('activate'), []);
  const fail = useCallback(() => setModal('failed'), []);
  const checkout = useCallback(async () => {
    if (running.current) return;
    running.current = true; setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke('checkout-session', { body: {} });
      if (error || typeof data?.url !== 'string' || !data.url.startsWith('https://hubble.ge/app/#/subscribe?')) throw new Error('Checkout unavailable');
      setModal(null);
      const result = await openAuthSessionAsync(data.url, 'sarke2://payment/', { toolbarColor: '#17181A' });
      if (result.type !== 'success') {
        const latest = await usage.refetch();
        if (!activePackage(latest.data?.status, latest.data?.expiresAt)) setModal('failed');
      }
    } catch { setModal('failed'); }
    finally { running.current = false; setBusy(false); }
  }, [usage.refetch]);
  return <Context.Provider value={{ locked, loading: signedIn && !usage.data && usage.isFetching, active,
    expiresAt: usage.data?.expiresAt ?? null, lifetime: usage.data?.lifetime === true, prompt, fail, checkout, refresh,
    guard: action => { if (locked) prompt(); else action(); } }}>
    {children}
    {Platform.OS === 'android' && <ActivationModal visible={modal !== null} failed={modal === 'failed'} busy={busy}
      onClose={() => setModal(null)} onActivate={checkout} />}
  </Context.Provider>;
}

export function useActivation() {
  const access = useContext(Context);
  if (!access) throw new Error('ActivationProvider is missing');
  return access;
}
