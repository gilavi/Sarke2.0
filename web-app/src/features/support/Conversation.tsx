import { useEffect, useRef } from 'react';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, FileDown, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import { consoleClient as client } from './consoleClient';
import { supportApi, type Thread, type SupportFile } from './supportApi';
import { ConsoleComposer } from './ConsoleComposer';
const api = supportApi(client);

export function Conversation({ thread, userId, onBack }: { thread: Thread; userId: string; onBack: () => void }) {
  const qc = useQueryClient(); const bottom = useRef<HTMLDivElement>(null);
  const query = useInfiniteQuery({ queryKey: ['support', 'messages', thread.id], initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam }) => api.messages(thread.id, pageParam),
    getNextPageParam: page => page.length === 60 ? page[0].seq : undefined, refetchInterval: 8000, retry: 1 });
  const messages = [...(query.data?.pages ?? [])].reverse().flat();
  const latest = messages.at(-1)?.seq ?? 0;
  useEffect(() => {
    if (!latest || document.visibilityState !== 'visible') return;
    void api.read(thread.id, latest).catch(() => {});
    bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [latest, thread.id]);
  async function manage(action: string) {
    try { await api.manage(thread.id, action); await qc.invalidateQueries({ queryKey: ['support', 'inbox'] }); }
    catch { toast.error('ცვლილება ვერ შეინახა. გადაამოწმე კავშირი და წვდომა.'); }
  }
  async function download(file: SupportFile) {
    // Reserve the tab synchronously to avoid browser popup blocking.
    const tab = window.open('about:blank', '_blank'); if (tab) tab.opener = null;
    try { const url = await api.download(file); if (tab) tab.location.replace(url); else window.location.assign(url); }
    catch { tab?.close(); toast.error('ფაილი ვერ გაიხსნა. სცადე თავიდან.'); }
  }
  return <section className="console-conversation"><header className="console-conversation-heading">
    <button className="console-mobile-back" aria-label="მიმოწერების სია" onClick={onBack}><ArrowLeft /></button>
    <div><strong>{thread.customer_label}</strong><small>{thread.status === 'resolved' ? 'მიმოწერა დასრულებულია' : 'აქტიური მიმოწერა'}</small></div>
    <div className="console-conversation-actions"><button onClick={() => void manage(thread.assigned_to === userId ? 'unassign' : 'assign')}>{thread.assigned_to === userId ? 'მოხსნა' : 'ჩემზე აღება'}</button>
      <button onClick={() => void manage(thread.status === 'open' ? 'resolved' : 'open')}>{thread.status === 'open' ? 'დასრულება' : 'გახსნა'}</button></div>
    </header><div className="console-messages" aria-label="შეტყობინებები">
      {query.hasNextPage && <button className="console-history" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>ძველი შეტყობინებები</button>}
      {query.isPending && <p className="console-hint">შეტყობინებები იტვირთება…</p>}
      {query.isError && <p role="alert" className="console-error">შეტყობინებები ვერ ჩაიტვირთა. <button onClick={() => void query.refetch()}>სცადე თავიდან</button></p>}
      {query.isSuccess && messages.length === 0 && <p className="console-hint">მომხმარებელს შეტყობინება ჯერ არ გამოუგზავნია.</p>}
      {messages.map(m => <article key={m.id} className={`console-message ${m.sender_kind === 'staff' ? 'outgoing' : 'incoming'}`}>
        {m.sender_kind === 'staff' && <small className="console-sender">Hubble მხარდაჭერა</small>}
        {m.body && <p>{m.body}</p>}
        {m.support_files && <button className="console-file" onClick={() => void download(m.support_files!)}><FileDown size={22} /><span>{m.support_files.name}<small>{Math.ceil(m.support_files.size_bytes / 1024)} კბ · ჩამოტვირთვა</small></span></button>}
        <footer><time>{new Date(m.created_at).toLocaleString('ka-GE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>
          {m.sender_kind === 'staff' && <CheckCheck size={15} aria-label={thread.customer_read_seq >= m.seq ? 'წაკითხულია' : 'გაგზავნილია'} className={thread.customer_read_seq >= m.seq ? 'is-read' : ''} />}</footer>
      </article>)}<div ref={bottom} />
    </div><ConsoleComposer threadId={thread.id} />
  </section>;
}
