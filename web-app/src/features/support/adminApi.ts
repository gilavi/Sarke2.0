import { consoleClient } from './consoleClient';

export type UserFilter = 'all' | 'active' | 'inactive' | 'lifetime';
export type AdminUser = {
  id: string; email: string | null; first_name: string | null; last_name: string | null;
  created_at: string; subscription_status: string; expires_at: string | null;
  lifetime: boolean; access_active: boolean; profile_exists: boolean; is_owner: boolean;
  granted_at: string | null;
};
export type Overview = { total: number; active: number; inactive: number; lifetime: number;
  monthly_active: number; registered_30_days: number; unread_chats: number; as_of: string };
export type UserPage = { items: AdminUser[]; total: number; as_of: string };

async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await consoleClient.rpc(name, args);
  if (error) throw error;
  return data as T;
}
export const adminApi = {
  overview: () => call<Overview>('admin_overview'),
  users: (search: string, filter: UserFilter, page: number) => call<UserPage>('admin_users', {
    p_search: search.trim(), p_filter: filter, p_offset: page * 25, p_limit: 25,
  }),
  grant: (id: string) => call<{ user_id: string; lifetime: boolean; already_granted: boolean }>('admin_grant_lifetime', { p_user: id }),
};
export function userName(user: AdminUser) {
  return [user.first_name, user.last_name].filter(Boolean).join(' ').trim() || 'სახელი მითითებული არ არის';
}
export function planName(user: AdminUser) {
  if (user.lifetime) return 'უვადო სრული წვდომა';
  if (user.access_active) return 'სრული პაკეტი · 30 დღე';
  return user.expires_at ? 'სრული პაკეტი · არააქტიური' : 'აქტიური პაკეტის გარეშე';
}
export function formatDate(date: string | null, withTime = false) {
  if (!date) return '—';
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return '—';
  return value.toLocaleString('ka-GE', { timeZone: 'Asia/Tbilisi', year: 'numeric', month: 'short', day: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } as const : {}) });
}
