import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useSession } from '../../lib/session';
import { supportApi, type Thread } from './supportApi';

export const customerSupport = supportApi(supabase);
/** Fetches the current user's thread; opening chat creates it, Home only reads. */
export function useSupportThread(open = false) {
  const { state } = useSession(); const qc = useQueryClient();
  const userId = state.status === 'signedIn' ? state.session.user.id : null;
  const query = useQuery({ queryKey: ['support', userId, 'thread', open], enabled: !!userId, gcTime: 0,
    queryFn: async () => {
      if (open) return customerSupport.open();
      const r = await supabase.from('support_threads').select('*').eq('user_id', userId!).maybeSingle();
      if (r.error) throw r.error; return r.data as Thread | null;
    }, refetchInterval: 15_000, staleTime: 0, retry: 1 });
  useEffect(() => {
    if (!userId) return;
    const channel = supabase.channel(`support-${userId}-${open}`).on('postgres_changes', {
      event: 'UPDATE', schema: 'public', table: 'support_threads', filter: `user_id=eq.${userId}`,
    }, () => void qc.invalidateQueries({ queryKey: ['support', userId] })).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId, open, qc]);
  return { query, userId };
}
