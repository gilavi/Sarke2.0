import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from './supabase';
import { useAuth } from './auth';
import { accountKeys } from '@/app/queryKeys';

export interface PdfUsage {
  count: number;
  limit: null;
  isLocked: boolean;
  status: 'free' | 'active' | 'expired';
  expiresAt: string | null;
  lifetime?: boolean;
  cancelledAt: string | null;
}

export function usePdfUsage() {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  return useQuery<PdfUsage>({
    queryKey: accountKeys.pdfUsage(userId ?? undefined),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('users')
        .select('pdf_count, subscription_status, subscription_expires_at, subscription_cancelled_at, subscription_lifetime')
        .eq('id', userId!)
        .single();
      if (error) throw error;
      const count = (data.pdf_count as number) ?? 0;
      let status = ((data.subscription_status as string) ?? 'free') as PdfUsage['status'];
      const expiresAt = data.subscription_expires_at
        ? new Date(data.subscription_expires_at as string)
        : null;
      // Mirror the SQL auto-expiry logic so the UI reflects lapsed subscriptions immediately.
      if (status === 'active' && !(expiresAt && expiresAt.getTime() > Date.now())) {
        status = 'expired';
      }
      return {
        count,
        limit: null,
        isLocked: status !== 'active',
        status,
        expiresAt: (data.subscription_expires_at as string | null) ?? null,
        lifetime: data.subscription_lifetime === true,
        cancelledAt: (data.subscription_cancelled_at as string | null) ?? null,
      };
    },
    enabled: !!userId,
  });
}

export function useInvalidatePdfUsage() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: accountKeys.pdfUsage() });
}
