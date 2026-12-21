import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, RefreshCw } from 'lucide-react';
import { adminApi, formatDate, type FinanceTotal } from './adminApi';

export function money(tetri: number | null) {
  return tetri === null ? 'დასაზუსტებელია' : `${(tetri / 100).toLocaleString('ka-GE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₾`;
}
function monthRange() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tbilisi', year: 'numeric', month: '2-digit' }).formatToParts(new Date());
  const year = parts.find(p => p.type === 'year')!.value;
  const month = parts.find(p => p.type === 'month')!.value;
  return { from: `${year}-${month}-01`, to: `${year}-${month}-${new Date(Date.UTC(+year, +month, 0)).getUTCDate()}` };
}
function Total({ title, data }: { title: string; data: FinanceTotal }) {
  return <article className="admin-stat finance-stat"><span>{title}</span><strong>{money(data.net_tetri)}</strong>
    <small>{data.purchases} შეძენა · გადახდილი {money(data.gross_tetri)}</small>
    <small>დაბრუნებული {money(data.refund_tetri)}</small>
    {data.issues > 0 && <small role="alert">{data.issues} ჩანაწერის თანხა დასაზუსტებელია</small>}
  </article>;
}
export function FinancePanel() {
  const [range, setRange] = useState(monthRange); const [draft, setDraft] = useState(range); const [page, setPage] = useState(0);
  const query = useQuery({ queryKey: ['admin', 'finance', range.from, range.to, page], queryFn: () => adminApi.finance(range.from, range.to, page), retry: 1, refetchInterval: 30_000 });
  const invalid = Boolean(draft.from && draft.to && draft.from > draft.to);
  const d = query.isError ? undefined : query.data;
  function apply(e: FormEvent) { e.preventDefault(); if (!invalid) { setRange(draft); setPage(0); } }
  return <section className="admin-page">
    <div className="admin-page-heading"><div><p className="console-eyebrow">დადასტურებული გადახდები</p><h1>ფინანსური</h1><p>პაკეტის შეძენები და შემოსავალი · ლარი</p></div>
      <button disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw size={18} /> განახლება</button></div>
    <form className="admin-toolbar finance-filter" onSubmit={apply}>
      <label>თარიღიდან<input type="date" aria-label="თარიღიდან" value={draft.from} onChange={e => setDraft({ ...draft, from: e.target.value })} /></label>
      <label>თარიღამდე<input type="date" aria-label="თარიღამდე" value={draft.to} onChange={e => setDraft({ ...draft, to: e.target.value })} /></label>
      <button className="primary" disabled={invalid}>ფილტრის გამოყენება</button>
      <button type="button" onClick={() => { setDraft({ from: '', to: '' }); setRange({ from: '', to: '' }); setPage(0); }}>ყველა პერიოდი</button>
      {invalid && <p className="console-error" role="alert">საწყისი თარიღი საბოლოო თარიღზე გვიანი არ უნდა იყოს.</p>}
    </form>
    {query.isError ? <div className="admin-error" role="alert">ფინანსური მონაცემები ვერ ჩაიტვირთა. <button onClick={() => void query.refetch()}>ხელახლა ცდა</button></div> : !d ? <p role="status" className="console-hint">გადახდები იტვირთება…</p> : <>
      <div className="admin-stats finance-stats"><Total title="სულ შემოსავალი" data={d.totals.all} /><Total title="მიმდინარე თვეში" data={d.totals.month} /><Total title="არჩეულ პერიოდში" data={d.totals.selected} /></div>
      <p className="admin-note">შერჩეული პერიოდი: {range.from || 'დასაწყისიდან'} — {range.to || 'დღემდე'}. თარიღები მოიცავს სრულ დღეს, თბილისის დროით.</p>
      {d.items.length === 0 ? <p className="admin-empty">ამ პერიოდში არსებული მომხმარებლების შეძენები არ მოიძებნა.</p> : <div className="admin-table-scroll"><table className="admin-users-table finance-table"><thead><tr><th>მომხმარებელი</th><th>შეძენა</th><th>გადახდილი</th><th>დაბრუნებული</th><th>შემოსავალი</th></tr></thead>
        <tbody>{d.items.map(item => <tr key={item.id}><td><strong>{[item.first_name, item.last_name].filter(Boolean).join(' ') || 'მომხმარებელი'}</strong><span>{item.email || 'ელფოსტა არ არის'}</span></td>
          <td>{formatDate(item.paid_at, true)}<span>სრული პაკეტი · 30 დღე</span></td><td>{item.issues ? 'დასაზუსტებელია' : money(item.gross_tetri)}</td><td>{item.issues ? 'დასაზუსტებელია' : money(item.refund_tetri)}</td><td>{money(item.issues ? null : item.gross_tetri - item.refund_tetri)}</td></tr>)}</tbody></table></div>}
      <div className="admin-pagination"><span>{d.total} შეძენის ჩანაწერი · გვერდი {page + 1}</span><button disabled={page === 0} onClick={() => setPage(p => p - 1)} aria-label="წინა გვერდი"><ArrowLeft size={17} /></button><button disabled={(page + 1) * 25 >= d.total} onClick={() => setPage(p => p + 1)} aria-label="შემდეგი გვერდი"><ArrowRight size={17} /></button></div>
      <p className="admin-note">შემოსავალი = რეალურად გადახდილი თანხა − დადასტურებული დაბრუნება, საბანკო საკომისიოს გამოკლებამდე. დაბრუნება მიეკუთვნება თავდაპირველი შეძენის თარიღს. უფასოდ მინიჭებული წვდომა და წარუმატებელი გადახდები არ ითვლება.</p>
      <p className="admin-note">არჩეულ ჯამში შედის წაშლილი ანგარიშების {d.totals.selected.anonymous_purchases} შეძენა — მხოლოდ ანონიმური თანხები. მომხმარებლისა და გადახდის ინდივიდუალური მონაცემები წაშლილია. ამ ფუნქციის ამოქმედებამდე წაშლილი გადახდების აღდგენა შეუძლებელია.</p>
      <p className="admin-note">განახლებულია: {formatDate(d.as_of, true)}</p>
    </>}
  </section>;
}
