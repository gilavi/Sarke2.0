import { consoleClient } from './consoleClient';

export type UserFilter = 'all' | 'active' | 'inactive' | 'lifetime' | 'monthly' | 'expired' | 'expiring' | 'gift';
export type UserSort = 'newest' | 'oldest' | 'name' | 'expiry';
export type AdminUser = {
  id: string; email: string | null; first_name: string | null; last_name: string | null;
  created_at: string; subscription_status: string; expires_at: string | null;
  lifetime: boolean; access_active: boolean; profile_exists: boolean; is_owner: boolean;
  granted_at: string | null;
  gift_starts_on?: string | null; gift_ends_on?: string | null;
  gift_status?: 'scheduled' | 'active' | 'expired' | null; paid_active?: boolean;
};
export type Overview = { total: number; active: number; inactive: number; lifetime: number;
  monthly_active: number; gift_active?: number; registered_30_days: number; unread_chats: number; as_of: string;
  deleted_accounts: number; deletion_tracking_started_at: string };
export type UserPage = { items: AdminUser[]; total: number; as_of: string };
export type ProfileEdit = { firstName: string; lastName: string; email: string };
export type StaffRole = 'owner' | 'admin' | 'operator';
export type StaffMember = { id: string; email: string | null; first_name: string | null; last_name: string | null;
  role: StaffRole; active: boolean; modified_at: string; mfa_ready: boolean };
export type FinanceTotal = { gross_tetri: number; refund_tetri: number; net_tetri: number | null; purchases: number; issues: number; anonymous_purchases: number };
export type FinancePage = { totals: { all: FinanceTotal; month: FinanceTotal; selected: FinanceTotal }; total: number; as_of: string;
  items: { id: string; user_id: string; email: string | null; first_name: string | null; last_name: string | null;
    paid_at: string; gross_tetri: number; refund_tetri: number; issues: number }[] };

async function accountAction(body: Record<string, unknown>): Promise<void> {
  const { data, error } = await consoleClient.functions.invoke('admin-account', { body });
  if (error) {
    let code = 'action_failed';
    try { code = (await error.context?.json())?.code || code; } catch { /* network error */ }
    throw new Error(code);
  }
  if (data?.ok !== true) throw new Error(data?.code || 'action_failed');
}

async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await consoleClient.rpc(name, args);
  if (error) throw error;
  return data as T;
}
export const adminApi = {
  finance: (from: string, to: string, page: number) => call<FinancePage>('admin_finance', { p_from: from || null, p_to: to || null, p_offset: page * 25, p_limit: 25 }),
  staff: () => call<StaffMember[]>('admin_staff_list'),
  setStaff: (id: string, role: 'admin' | 'operator' | 'none', version: string | null) => call<{ ok: boolean }>('admin_staff_set', { p_user: id, p_role: role, p_expected_version: version }),
  overview: () => call<Overview>('admin_overview'),
  users: (search: string, filter: UserFilter, page: number) => call<UserPage>('admin_users', {
    p_search: search.trim(), p_filter: filter, p_offset: page * 25, p_limit: 25,
  }),
  filteredUsers: (search: string, filter: UserFilter, from: string, to: string, sort: UserSort, page: number) => call<UserPage>('admin_users_filtered', {
    p_search: search.trim(), p_filter: filter, p_from: from || null, p_to: to || null, p_sort: sort, p_offset: page * 25, p_limit: 25,
  }),
  grant: (id: string) => call<{ user_id: string; lifetime: boolean; already_granted: boolean }>('admin_grant_lifetime', { p_user: id }),
  grantTimed: (user: AdminUser, from: string, to: string) =>
    call<Pick<AdminUser, 'gift_starts_on' | 'gift_ends_on' | 'gift_status' | 'subscription_status' | 'expires_at' | 'access_active'>>(
      'admin_grant_timed_access', { p_user: user.id, p_from: from, p_to: to,
        p_expected_from: user.gift_starts_on ?? null, p_expected_to: user.gift_ends_on ?? null },
    ),
  edit: (user: AdminUser, fields: ProfileEdit) => accountAction({ userId: user.id, expectedEmail: user.email, action: 'profile', ...fields }),
  recover: (user: AdminUser) => accountAction({ userId: user.id, expectedEmail: user.email, action: 'recovery' }),
};
export function userName(user: AdminUser) {
  return [user.first_name, user.last_name].filter(Boolean).join(' ').trim() || 'სახელი მითითებული არ არის';
}
export function planName(user: AdminUser) {
  if (user.lifetime) return 'უვადო სრული წვდომა';
  if (user.gift_status === 'active' && !user.paid_active) return 'უფასო სრული წვდომა';
  if (user.access_active) return 'სრული პაკეტი · 30 დღე';
  if (user.gift_status === 'scheduled') return 'დაგეგმილი უფასო წვდომა';
  if (user.gift_status === 'expired') return 'უფასო წვდომა · დასრულებული';
  return user.expires_at ? 'სრული პაკეტი · არააქტიური' : 'აქტიური პაკეტის გარეშე';
}
export function registrationDate(date: string | null) {
  if (!date || Number.isNaN(new Date(date).getTime())) return '—';
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tbilisi', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(date));
  const part = (type: string) => parts.find(p => p.type === type)?.value || '';
  return `${part('day')}.${part('month')}.${part('year')} · ${part('hour')}:${part('minute')}`;
}
export function formatDate(date: string | null, withTime = false) {
  if (!date) return '—';
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return '—';
  return value.toLocaleString('ka-GE', { timeZone: 'Asia/Tbilisi', year: 'numeric', month: 'short', day: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } as const : {}) });
}
