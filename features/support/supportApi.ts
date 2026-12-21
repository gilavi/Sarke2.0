import { STORAGE_BUCKETS } from '../../lib/supabase';
import type { SupabaseClient } from '@supabase/supabase-js';

export type Thread = {
  id: string; user_id: string; customer_label: string; status: 'open' | 'resolved';
  assigned_to: string | null; customer_read_seq: number; staff_read_seq: number;
  last_seq: number; last_sender_kind: 'customer' | 'staff' | null; last_message_at: string;
};
export type SupportFile = { id: string; thread_id: string; name: string; mime: string; size_bytes: number; ready: boolean };
export type Message = { id: string; seq: number; thread_id: string; sender_id: string;
  sender_kind: 'customer' | 'staff'; body: string; file_id: string | null; created_at: string;
  support_files: SupportFile | null };
export const SUPPORT_BUCKET = STORAGE_BUCKETS.supportFiles;
export const FILE_TYPES = '.jpg,.jpeg,.png,.webp,.pdf,.txt,.mp4,.docx,.xlsx';
const types: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
  pdf: 'application/pdf', txt: 'text/plain', mp4: 'video/mp4',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
export function fileMime(name: string, size: number) {
  const mime = types[name.split('.').pop()?.toLowerCase() ?? ''];
  if (!mime || size < 1 || size > 10 * 1024 * 1024 || name.length > 160 || /[/\\\x00-\x1f]/.test(name))
    throw new Error('აირჩიე ფოტო, PDF, TXT, MP4, DOCX ან XLSX — მაქსიმუმ 10 მბ.');
  return mime;
}
function checked<T>(r: { data: T; error: unknown }): T { if (r.error) throw r.error; return r.data; }
/** Calls authenticated SQL RPCs; the server owns sender identity, scope and rate limits. */
export function supportApi(client: SupabaseClient) {
  return {
    open: async () => checked(await client.rpc('support_open_thread')) as Thread,
    inbox: async () => checked(await client.from('support_threads').select('*').order('last_message_at', { ascending: false }).limit(500)) as Thread[],
    messages: async (thread: string, before?: number) => {
      let query = client.from('support_messages').select('*,support_files(*)').eq('thread_id', thread).order('seq', { ascending: false }).limit(60);
      if (before) query = query.lt('seq', before);
      return (checked(await query) as Message[]).reverse();
    },
    send: async (thread: string, id: string, body: string, file: string | null) => checked(await client.rpc('support_send', { p_thread: thread, p_id: id, p_body: body, p_file: file })),
    read: async (thread: string, seq: number) => checked(await client.rpc('support_mark_read', { p_thread: thread, p_seq: seq })),
    manage: async (thread: string, action: string) => checked(await client.rpc('support_manage_thread', { p_thread: thread, p_action: action })),
    prepare: async (thread: string, name: string, size: number) => checked(await client.rpc('support_prepare_file', { p_thread: thread, p_name: name, p_mime: fileMime(name, size), p_size: size })) as SupportFile,
    download: async (file: SupportFile) => {
      const result = checked(await client.storage.from(SUPPORT_BUCKET).createSignedUrl(`${file.thread_id}/${file.id}`, 60, { download: file.name }));
      if (!result?.signedUrl) throw new Error('File unavailable'); return result.signedUrl;
    },
  };
}
