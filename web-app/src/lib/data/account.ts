import { supabase } from '@/lib/supabase';

export type SubscriptionStatus = 'free' | 'active' | 'lapsed' | string;

export interface AccountUsage {
  status: SubscriptionStatus;
  expiresAt: string | null;
  pdfCount: number;
  pdfLimit: null;
}

// Usage is statistical; an active package has no quantity quota.

export async function getAccountUsage(userId: string): Promise<AccountUsage> {
  const { data, error } = await supabase
    .from('users')
    .select('pdf_count, subscription_status, subscription_expires_at')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  let status = ((data?.subscription_status as string) ?? 'free') as SubscriptionStatus;
  const expiresAt = (data?.subscription_expires_at as string | null) ?? null;
  if (status === 'active' && !(expiresAt && Date.parse(expiresAt) > Date.now())) status = 'lapsed';
  return {
    status,
    expiresAt,
    pdfCount: (data?.pdf_count as number | null) ?? 0,
    pdfLimit: null,
  };
}

export async function updateUserName(
  userId: string,
  firstName: string,
  lastName: string,
): Promise<void> {
  // Update auth metadata (used by signup flows / session.user_metadata) and
  // the public.users row in parallel; the row is what the dashboard reads.
  const [{ error: metaErr }, { error: rowErr }] = await Promise.all([
    supabase.auth.updateUser({ data: { first_name: firstName, last_name: lastName } }),
    supabase
      .from('users')
      .update({ first_name: firstName, last_name: lastName })
      .eq('id', userId),
  ]);
  if (metaErr) throw metaErr;
  if (rowErr) throw rowErr;
}

/** Permanently deletes the currently authenticated Supabase user. */
export async function deleteAccount(): Promise<void> {
  const { data, error } = await supabase.functions.invoke('delete-account', { body: {} });
  if (error) throw new Error('წაშლა ჯერ არ დასრულებულა. გთხოვთ, სცადოთ თავიდან — პროცესი გაგრძელდება.');
  if (data?.ok !== true) throw new Error('ანგარიშის წაშლა ვერ დადასტურდა. სცადეთ თავიდან.');
  // Clear the local browser session after the server has deleted the account.
  await supabase.auth.signOut({ scope: 'local' });
  // Remove this dashboard's persisted drafts/preferences as well as its session.
  for (const storage of [localStorage, sessionStorage]) {
    for (const key of Object.keys(storage)) {
      if (/^(hubble[.:-]|sarke[.:-]|sb-|regulation_|regulations_|pending-create)/.test(key)) storage.removeItem(key);
    }
  }
}
