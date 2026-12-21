import { supabase } from './supabase';

export interface PdfGateResult {
  allowed: boolean;
  count: number;
  /** null means there is no quantity quota. */
  limit: number | null;
  reason?: 'activation_required';
}

/** Compatibility name for existing callers; denial now means inactive package, never a quantity cap. */
export class PdfLimitReachedError extends Error {
  constructor(readonly count = 0, readonly limit: number | null = null) {
    super('Profile activation required');
    this.name = 'PdfLimitReachedError';
  }
}

/** Checks the current paid entitlement on the server and records usage for statistics only. */
export async function checkAndIncrementPdfCount(userId: string): Promise<PdfGateResult> {
  const { data, error } = await supabase.rpc('increment_pdf_count', { user_id: userId });
  if (error) throw error;
  const result = data as unknown as PdfGateResult | null;
  if (!result || typeof result.allowed !== 'boolean') throw new Error('Invalid package response');
  if (!result.allowed) throw new PdfLimitReachedError(result.count, result.limit);
  return result;
}
