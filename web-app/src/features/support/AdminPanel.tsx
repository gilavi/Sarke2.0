import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, CheckCircle2, Gift, RefreshCw, Search, Users, X } from 'lucide-react';
import { adminApi, formatDate, registrationDate, planName, userName, type AdminUser, type UserFilter, type UserSort } from './adminApi';
import { UserAccountActions } from './UserAccountActions';

function LoadError({ retry }: { retry: () => void }) {
  return <div className="admin-error" role="alert"><p>მონაცემები ვერ ჩაიტვირთა. გადაამოწმე კავშირი და ადმინისტრატორის წვდომა.</p><button onClick={retry}>ხელახლა ცდა</button></div>;
}
export function AdminOverview({ onUsers, onSupport }: { onUsers: (filter: UserFilter) => void; onSupport: () => void }) {
  const query = useQuery({ queryKey: ['admin', 'overview'], queryFn: adminApi.overview, refetchInterval: 30_000, retry: 1 });
  const d = query.data;
  return <section className="admin-page">
    <div className="admin-page-heading"><div><p className="console-eyebrow">HUBBLE ADMIN</p><h1>მიმოხილვა</h1><p>მომხმარებლები და აპლიკაციაზე წვდომა</p></div>
      <button disabled={query.isFetching} onClick={() => void query.refetch()} aria-label="სტატისტიკის განახლება"><RefreshCw size={18} /> განახლება</button></div>
    {query.isError ? <LoadError retry={() => void query.refetch()} /> : !d ? <p className="console-hint" role="status">სტატისტიკა იტვირთება…</p> : <>
      <div className="admin-stats">
        <button className="admin-stat" onClick={() => onUsers('all')}><span>სულ რეგისტრირებული</span><strong>{d.total}</strong><small>ყველა არსებული ანგარიში <ArrowRight size={15} /></small></button>
        <button className="admin-stat active" onClick={() => onUsers('active')}><span>აქტიური პაკეტი</span><strong>{d.active}</strong><small>თვიური, უფასო და უვადო წვდომა <ArrowRight size={15} /></small></button>
        <button className="admin-stat" onClick={() => onUsers('inactive')}><span>არააქტიური პაკეტი</span><strong>{d.inactive}</strong><small>აპლიკაციის გამოყენება შეზღუდულია <ArrowRight size={15} /></small></button>
        <article className="admin-stat admin-stat-deleted" aria-label="წაშლილი ანგარიშები"><span>წაშლილი ანგარიშები</span><strong>{d.deleted_accounts}</strong><small>დასრულებული წაშლები · {formatDate(d.deletion_tracking_started_at)}-დან</small></article>
      </div>
      <div className="admin-summary-grid"><article className="admin-summary"><h2>აქტიური წვდომის განაწილება</h2>
        <div className="admin-breakdown"><span>თვიური სრული პაკეტი</span><strong>{d.monthly_active}</strong></div>
        <div className="admin-breakdown"><span>უვადო სრული წვდომა</span><strong>{d.lifetime}</strong></div>
        <div className="admin-breakdown"><span>ვადიანი უფასო წვდომა</span><strong>{d.gift_active ?? 0}</strong></div>
        <button onClick={() => onUsers('gift')}><Gift size={18} /> უფასო წვდომის პერიოდები</button>
        <button onClick={() => onUsers('lifetime')}><Gift size={18} /> უვადო წვდომის მქონე მომხმარებლები</button>
      </article><article className="admin-summary"><h2>ბოლო აქტივობა</h2>
        <div className="admin-breakdown"><span>რეგისტრაცია ბოლო 30 დღეში</span><strong>{d.registered_30_days}</strong></div>
        <div className="admin-breakdown"><span>წაუკითხავი მიმოწერები</span><strong>{d.unread_chats}</strong></div>
        <button onClick={onSupport}>საფორთის გახსნა <ArrowRight size={18} /></button>
      </article></div>
      <p className="admin-note">წაშლილი ანგარიშების რაოდენობა აღირიცხება {formatDate(d.deletion_tracking_started_at, true)}-დან. მანამდე წაშლილი ანგარიშები ამ რიცხვში არ შედის. ინახება მხოლოდ ჯამური რაოდენობა, მომხმარებლის მონაცემების გარეშე.</p>
      <p className="admin-note">ვადაგასული პაკეტი ავტომატურად ითვლება არააქტიურად. არსებული ანგარიშებისა და პაკეტების რაოდენობებში წაშლილი და წაშლის პროცესში მყოფი ანგარიშები არ შედის. განახლებულია: {formatDate(d.as_of, true)}.</p>
    </>}
  </section>;
}

export function AdminUsers({ initialFilter }: { initialFilter: UserFilter }) {
  const [search, setSearch] = useState(''); const [debounced, setDebounced] = useState('');
  const [filter, setFilter] = useState<UserFilter>(initialFilter); const [page, setPage] = useState(0);
  const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [sort, setSort] = useState<UserSort>('newest');
  const [selected, setSelected] = useState<AdminUser | null>(null);
  const invalidDates = Boolean(from && to && from > to);
  useEffect(() => { setFilter(initialFilter); setPage(0); }, [initialFilter]);
  useEffect(() => { const t = setTimeout(() => setDebounced(search.trim()), 250); return () => clearTimeout(t); }, [search]);
  const query = useQuery({ queryKey: ['admin', 'users', debounced, filter, from, to, sort, page], queryFn: () => adminApi.filteredUsers(debounced, filter, from, to, sort, page),
    enabled: !invalidDates && search.trim() === debounced, refetchInterval: 30_000, retry: 1 });
  const waiting = search.trim() !== debounced || query.isPending;
  const data = invalidDates || waiting || query.isError ? undefined : query.data;
  function clearFilters() { setSearch(''); setDebounced(''); setFilter('all'); setFrom(''); setTo(''); setSort('newest'); setPage(0); }
  return <section className="admin-page">
    <div className="admin-page-heading"><div><p className="console-eyebrow">ანგარიშები და პაკეტები</p><h1>მომხმარებლები</h1><p>მოძებნე ანგარიში და ნახე მისი წვდომა</p></div>
      <button disabled={query.isFetching || waiting || invalidDates} onClick={() => void query.refetch()} aria-label="მომხმარებლების განახლება"><RefreshCw size={18} /> განახლება</button></div>
    <div className="admin-toolbar"><label className="admin-search"><Search size={19} /><input aria-label="ანგარიშის ძებნა" placeholder="სახელი, გვარი ან ელფოსტა" maxLength={120} value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} /></label>
      <label className="admin-filter">პაკეტი<select aria-label="პაკეტი" value={filter} onChange={e => { setFilter(e.target.value as UserFilter); setPage(0); }}>
        <option value="all">ყველა</option><option value="active">აქტიური</option><option value="inactive">არააქტიური</option><option value="monthly">აქტიური თვიური</option><option value="lifetime">უვადო წვდომა</option><option value="gift">უფასო წვდომა</option><option value="expired">ვადაგასული</option><option value="expiring">ვადა გასდის 7 დღეში</option>
      </select></label></div>
    <div className="admin-directory-filters">
      <label>რეგისტრაცია — დან<input type="date" value={from} onChange={e => { setFrom(e.target.value); setPage(0); }} /></label>
      <label>რეგისტრაცია — მდე<input type="date" value={to} onChange={e => { setTo(e.target.value); setPage(0); }} /></label>
      <label className="admin-filter">დალაგება<select aria-label="დალაგება" value={sort} onChange={e => { setSort(e.target.value as UserSort); setPage(0); }}><option value="newest">ჯერ ახალი რეგისტრაციები</option><option value="oldest">ჯერ ძველი რეგისტრაციები</option><option value="name">სახელით — ა–ჰ</option><option value="expiry">პაკეტის ვადის მიხედვით</option></select></label>
      <button onClick={clearFilters}>ფილტრების გასუფთავება</button>
    </div>
    <p className="admin-note">პერიოდი ფილტრავს რეგისტრაციის თარიღს და მოიცავს არჩეულ სრულ დღეებს, თბილისის დროით.</p>
    {invalidDates ? <p className="console-error" role="alert">საწყისი თარიღი საბოლოო თარიღზე გვიანი არ უნდა იყოს.</p> : query.isError ? <LoadError retry={() => void query.refetch()} /> : waiting ? <p className="console-hint" role="status">მომხმარებლები იტვირთება…</p> : data && <>
      <div className="admin-results"><Users size={17} /> მოიძებნა {data.total} ანგარიში</div>
      {data.items.length === 0 ? <p className="admin-empty">ამ პირობებით მომხმარებელი ვერ მოიძებნა.</p> : <div className="admin-table-scroll"><table className="admin-users-table"><thead><tr><th>მომხმარებელი</th><th>პაკეტი</th><th>მოქმედების ვადა</th><th>სტატუსი</th><th>მოქმედება</th></tr></thead>
        <tbody>{data.items.map(user => <tr key={user.id}><td><strong>{userName(user)}</strong><span className="admin-registration">რეგისტრაცია: <time dateTime={user.created_at}>{registrationDate(user.created_at)}</time></span><span>{user.email || 'ელფოსტა არ არის'}</span>{user.is_owner && <small>მთავარი ადმინისტრატორი</small>}</td>
          <td>{planName(user)}</td><td>{user.lifetime ? 'უვადო' : user.gift_status && !user.paid_active && user.gift_starts_on && user.gift_ends_on
            ? formatGiftDate(user.gift_starts_on) + ' – ' + formatGiftDate(user.gift_ends_on) : formatDate(user.expires_at, true)}</td>
          <td><span className={`admin-badge ${user.access_active ? 'active' : ''}`}>{user.access_active ? 'აქტიური' : 'არააქტიური'}</span></td>
          <td><button onClick={() => setSelected(user)} aria-label={`დეტალები: ${user.email || userName(user)}`}>დეტალები <ArrowRight size={16} /></button></td></tr>)}</tbody></table></div>}
      <div className="admin-pagination"><span>{data.total ? `${page * 25 + 1}–${Math.min((page + 1) * 25, data.total)} / ${data.total}` : '0 ანგარიში'}</span>
        <button disabled={page === 0} onClick={() => setPage(p => Math.max(0, p - 1))} aria-label="წინა გვერდი"><ArrowLeft size={17} /></button>
        <button disabled={(page + 1) * 25 >= data.total} onClick={() => setPage(p => p + 1)} aria-label="შემდეგი გვერდი"><ArrowRight size={17} /></button></div>
      <p className="admin-note">ვადები ნაჩვენებია თბილისის დროით.</p>
    </>}
    {selected && <UserDetails key={selected.id} user={selected} onClose={() => setSelected(null)} />}
  </section>;
}

function UserDetails({ user: initialUser, onClose }: { user: AdminUser; onClose: () => void }) {
  const [user, setUser] = useState(initialUser);
  const [accountBusy, setAccountBusy] = useState(false);
  const ref = useRef<HTMLDialogElement>(null); const qc = useQueryClient();
  const [confirm, setConfirm] = useState(false); const [granted, setGranted] = useState(false);
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => dialog?.close(); }, []);
  const grant = useMutation({ mutationFn: () => adminApi.grant(user.id), retry: false,
    onSuccess: async () => { setGranted(true); setConfirm(false); await qc.invalidateQueries({ queryKey: ['admin'] }); } });
  const [giftOpen, setGiftOpen] = useState(false);
  const [giftFrom, setGiftFrom] = useState('');
  const [giftTo, setGiftTo] = useState('');
  const gift = useMutation({
    mutationFn: () => adminApi.grantTimed(user, giftFrom, giftTo),
    retry: false,
    onSuccess: async fields => {
      setUser(current => ({ ...current, ...fields }));
      setGiftOpen(false);
      await qc.invalidateQueries({ queryKey: ['admin'] });
    },
  });
  const today = tbilisiToday();
  const minStart = user.gift_starts_on && user.gift_starts_on < today ? user.gift_starts_on : today;
  const validGift = Boolean(giftFrom && giftTo && giftFrom <= giftTo && giftTo >= today &&
    (giftFrom >= today || giftFrom === user.gift_starts_on));
  const busy = grant.isPending || gift.isPending || accountBusy;
  const lifetime = user.lifetime || granted;
  return <dialog ref={ref} className="admin-detail" aria-labelledby="admin-user-title" onCancel={e => { e.preventDefault(); if (!busy) onClose(); }}>
    <div className="admin-detail-heading"><div><p className="console-eyebrow">მომხმარებლის ანგარიში</p><h2 id="admin-user-title">{userName(user)}</h2></div>
      <button aria-label="ფანჯრის დახურვა" disabled={busy} onClick={onClose}><X size={20} /></button></div>
    <p className="admin-detail-email">{user.email || 'ელფოსტა არ არის'}</p>
    <dl className="admin-detail-list"><div><dt>რეგისტრაცია</dt><dd>{registrationDate(user.created_at)}</dd></div>
      <div><dt>პაკეტი</dt><dd>{lifetime ? 'უვადო სრული წვდომა' : planName(user)}</dd></div>
      <div><dt>სტატუსი</dt><dd>{lifetime || user.access_active ? 'აქტიური' : 'არააქტიური'}</dd></div>
      <div><dt>მოქმედების ვადა</dt><dd>{lifetime ? 'უვადო' : formatDate(user.expires_at, true)}</dd></div>
      {!lifetime && user.access_active && user.expires_at && <div><dt>დარჩენილი დრო</dt><dd>{Math.max(0, Math.ceil((new Date(user.expires_at).getTime() - Date.now()) / 86400000))} დღე</dd></div>}
      {user.gift_starts_on && user.gift_ends_on && <div><dt>უფასო წვდომის პერიოდი</dt>
        <dd>{formatGiftDate(user.gift_starts_on)} – {formatGiftDate(user.gift_ends_on)} · {giftStatusLabel(user.gift_status)}</dd></div>}
      {user.granted_at && <div><dt>უვადო წვდომა მინიჭებულია</dt><dd>{formatDate(user.granted_at, true)}</dd></div>}
    </dl>
    {granted && <p role="status" className="admin-granted"><CheckCircle2 size={20} /> უვადო სრული წვდომა მინიჭებულია.</p>}
    {!user.profile_exists && <p className="console-error">ამ ანგარიშს პროფილი ჯერ არ აქვს. წვდომის მისანიჭებლად მომხმარებელმა რეგისტრაცია უნდა დაასრულოს.</p>}
    {grant.isError && <p role="alert" className="console-error">მინიჭება ვერ დადასტურდა. გადაამოწმე კავშირი და წვდომა, შემდეგ სცადე ხელახლა. განმეორებით დადასტურება გადახდას არ შექმნის.</p>}
    {gift.isSuccess && <p role="status" className="admin-granted"><CheckCircle2 size={20} /> უფასო წვდომის პერიოდი შენახულია.</p>}
    {!lifetime && user.profile_exists && !user.is_owner && !confirm && (giftOpen ?
      <form className="admin-confirm admin-gift-form" onSubmit={event => {
        event.preventDefault();
        if (validGift && !busy) gift.mutate();
      }}>
        <h3>უფასო სრული წვდომის პერიოდი</h3>
        <p>წვდომა მოქმედებს თბილისის დროით და მოიცავს არჩეულ ბოლო დღეს.</p>
        <div className="admin-gift-dates">
          <label>დაწყების თარიღი<input type="date" min={minStart} max="9999-12-30" required value={giftFrom}
            disabled={busy} onChange={event => setGiftFrom(event.target.value)} /></label>
          <label>დასრულების თარიღი<input type="date" min={giftFrom > today ? giftFrom : today} max="9999-12-30" required value={giftTo}
            disabled={busy} onChange={event => setGiftTo(event.target.value)} /></label>
        </div>
        {giftFrom && giftTo && !validGift && <p className="console-error" role="alert">შეამოწმე დაწყებისა და დასრულების თარიღები.</p>}
        {gift.isError && <p className="console-error" role="alert">{'code' in gift.error && gift.error.code === 'PT409'
          ? 'პერიოდი სხვა ადმინისტრატორმა შეცვალა. დახურე დეტალები და გახსენი ხელახლა.'
          : 'უფასო წვდომის პერიოდი ვერ შეინახა. გადაამოწმე თარიღები და სცადე ხელახლა.'}</p>}
        <div><button type="button" disabled={busy} onClick={() => setGiftOpen(false)}>გაუქმება</button>
          <button className="primary" type="submit" disabled={busy || !validGift}>{gift.isPending ? 'ინახება…' : 'პერიოდის დადასტურება'}</button></div>
      </form>
      : <button disabled={busy} className="primary admin-grant-button" onClick={() => {
        gift.reset();
        setGiftFrom(user.gift_status === 'expired' ? today : user.gift_starts_on ?? today);
        setGiftTo(user.gift_status === 'expired' ? '' : user.gift_ends_on ?? '');
        setGiftOpen(true);
      }}><Gift size={18} /> {user.gift_starts_on ? 'უფასო წვდომის პერიოდის შეცვლა' : 'უფასო წვდომის მინიჭება'}</button>)}
    {!giftOpen && !lifetime && user.profile_exists && !user.is_owner && (confirm ? <section className="admin-confirm"><h3>მიანიჭო უვადო სრული წვდომა?</h3>
      <p><strong>{user.email || userName(user)}</strong> აპლიკაციას უფასოდ და უვადოდ გამოიყენებს. ეს არ არის ადმინისტრატორის უფლება. არსებული გადახდები უცვლელი დარჩება.</p>
      <div><button disabled={busy} onClick={() => setConfirm(false)}>გაუქმება</button><button className="primary" disabled={busy} onClick={() => grant.mutate()}>{grant.isPending ? 'ინიჭება…' : 'დიახ, მიანიჭე უვადოდ'}</button></div>
    </section> : <button disabled={accountBusy} className="primary admin-grant-button" onClick={() => { grant.reset(); setConfirm(true); }}><Gift size={18} /> უვადო წვდომის მინიჭება</button>)}
    {lifetime && !granted && <p className="admin-note">ამ ანგარიშს უკვე აქვს მუდმივი სრული წვდომა. პაკეტის შეძენა არ სჭირდება.</p>}
    <UserAccountActions user={user} disabled={grant.isPending || gift.isPending} onBusy={setAccountBusy} onUpdated={fields => {
      setUser(current => ({ ...current, first_name: fields.firstName, last_name: fields.lastName, email: fields.email }));
      void qc.invalidateQueries({ queryKey: ['admin'] });
    }} />
  </dialog>;
}

function tbilisiToday() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tbilisi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

function formatGiftDate(date: string | null | undefined) {
  return date ? formatDate(date + 'T12:00:00+04:00') : '—';
}

function giftStatusLabel(status: AdminUser['gift_status']) {
  if (status === 'scheduled') return 'დაგეგმილია';
  return status === 'active' ? 'აქტიურია' : 'დასრულებულია';
}
