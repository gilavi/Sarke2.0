import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageCircle, Search, ShieldCheck } from 'lucide-react';
import { consoleClient as client } from './consoleClient';
import { supportApi } from './supportApi';
import { Conversation } from './Conversation';
const api = supportApi(client);

export function ConsoleInbox({ userId }: { userId: string }) {
  const qc = useQueryClient(); const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState(''); const [filter, setFilter] = useState('open');
  const query = useQuery({ queryKey: ['support', 'inbox'], queryFn: api.inbox, refetchInterval: 10_000, retry: 1 });
  useEffect(() => {
    const channel = client.channel('console-inbox').on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'support_threads' }, () => void qc.invalidateQueries({ queryKey: ['support'] }))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'support_threads' }, () => void qc.invalidateQueries({ queryKey: ['support', 'inbox'] })).subscribe();
    return () => { void client.removeChannel(channel); };
  }, [qc]);
  const all = query.data ?? [];
  const threads = all.filter(t => (filter === 'all' || t.status === filter) && t.customer_label.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  const current = all.find(t => t.id === selected);
  return <div className={`console-workspace ${current ? 'has-conversation' : ''}`}>
    <nav className="console-rail" aria-label="ადმინისტრაცია"><span className="rail-active"><MessageCircle /> საფორთი</span><span><ShieldCheck /> დაცულია</span></nav>
    <aside className="console-inbox"><div className="console-inbox-heading"><h1>მიმოწერები</h1><span>{all.filter(t => t.status === 'open').length}</span></div>
      <label className="console-search"><Search size={18} /><input placeholder="მომხმარებლის ძებნა" aria-label="მომხმარებლის ძებნა" value={search} onChange={e => setSearch(e.target.value)} /></label>
      <div className="console-filters">{[['open', 'აქტიური'], ['resolved', 'დასრულებული'], ['all', 'ყველა']].map(([key, label]) => <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>)}</div>
      {query.isPending && <p className="console-hint">მიმოწერები იტვირთება…</p>}
      {query.isError && <div role="alert" className="console-error">ჩატვირთვა ვერ მოხერხდა. <button onClick={() => void query.refetch()}>განახლება</button></div>}
      {query.isSuccess && threads.length === 0 && <p className="console-hint">მიმოწერა ჯერ არ არის.</p>}
      <div className="console-thread-list">{threads.map(t => {
        const unread = t.last_sender_kind === 'customer' && t.last_seq > t.staff_read_seq;
        return <button key={t.id} className={`console-thread ${selected === t.id ? 'selected' : ''}`} onClick={() => setSelected(t.id)} aria-pressed={selected === t.id}>
          <span className="console-avatar">{t.customer_label.slice(0, 1).toUpperCase()}</span>
          <span className="console-thread-text"><strong>{t.customer_label}</strong><small>{t.assigned_to === userId ? 'ჩემი მიმოწერა' : t.assigned_to ? 'ოპერატორთან' : 'მიუნიჭებელი'} · {t.status === 'resolved' ? 'დასრულებული' : 'აქტიური'}</small></span>
          <span className="console-thread-meta"><time>{new Date(t.last_message_at).toLocaleTimeString('ka-GE', { hour: '2-digit', minute: '2-digit' })}</time>{unread && <i aria-label="წაუკითხავი შეტყობინება" />}</span>
        </button>;
      })}</div>
      {all.length === 500 && <p className="console-hint">ნაჩვენებია ბოლო 500 მიმოწერა.</p>}
    </aside>
    {current ? <Conversation key={current.id} thread={current} userId={userId} onBack={() => setSelected(null)} /> : <section className="console-welcome"><MessageCircle size={60} /><h2>Hubble მხარდაჭერა</h2><p>აირჩიე მიმოწერა პასუხის გასაცემად.</p><small>მიმოწერები ხელმისაწვდომია მხოლოდ ავტორიზებული თანამშრომლებისთვის.</small></section>}
  </div>;
}
