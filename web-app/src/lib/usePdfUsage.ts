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
  paidActive?: boolean;
  giftStatus?: 'scheduled' | 'active' | 'expired' | null;
  giftStartsOn?: string | null;
  giftEndsOn?: string | null;
  cancelledAt: string | null;
}

export function usePdfUsage() {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  return useQuery<PdfUsage>({
    queryKey: accountKeys.pdfUsage(userId ?? undefined),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_my_package_access');
      if (error) throw error;
      if (!data) throw new Error('Package access unavailable');
      return data as unknown as PdfUsage;
    },
    enabled: !!userId,
    refetchInterval: ({ state: { data } }) => data && (data.status !== 'active' || data.giftStatus === 'active' || data.giftStatus === 'scheduled') ? 30_000 : false,
  });
}

export function useInvalidatePdfUsage() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: accountKeys.pdfUsage() });
}
