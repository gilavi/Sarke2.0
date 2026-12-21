import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, Search, X } from 'lucide-react';
import { adminApi, type StaffMember } from './adminApi';

const roleName = (role: string) => role === 'owner' ? 'მთავარი ადმინისტრატორი' : role === 'admin' ? 'ადმინისტრატორი' : role === 'operator' ? 'ოპერატორი' : 'წვდომის გაუქმება';
type Target = Pick<StaffMember, 'id' | 'email' | 'first_name' | 'last_name'>;
export function AdministrationPanel({ userId }: { userId: string }) {
  const [search, setSearch] = useState(''); const [debounced, setDebounced] = useState('');
  const [target, setTarget] = useState<{ user: Target; member?: StaffMember } | null>(null);
  const staff = useQuery({ queryKey: ['admin', 'staff'], queryFn: adminApi.staff, retry: 1, refetchInterval: 30_000 });
  useEffect(() => { const timer = setTimeout(() => setDebounced(search.trim()), 300); return () => clearTimeout(timer); }, [search]);
  const found = useQuery({ queryKey: ['admin', 'staff-search', debounced], queryFn: () => adminApi.users(debounced, 'all', 0), enabled: debounced.length >= 2 && debounced === search.trim(), retry: 1 });
  const waiting = debounced !== search.trim();
  return <section className="admin-page">
    <div className="admin-page-heading"><div><p className="console-eyebrow">გუნდი და წვდომები</p><h1>ადმინისტრირება</h1><p>მიანიჭე როლი უკვე რეგისტრირებულ მომხმარებელს</p></div><button disabled={staff.isFetching} onClick={() => void staff.refetch()}><RefreshCw size={18} /> განახლება</button></div>
    <div className="admin-summary-grid"><article className="admin-summary"><h2>ადმინისტრატორი</h2><p>სრული პანელი: მომხმარებლები, ფინანსები, როლების მართვა და საფორთი.</p></article><article className="admin-summary"><h2>ოპერატორი</h2><p>მხოლოდ საფორთის მიმოწერები და ფაილები. ფინანსები და მომხმარებლების მართვა მიუწვდომელია.</p></article></div>
    <p className="admin-note">ყველა თანამშრომელს სჭირდება ორფაქტორიანი ავტორიზაცია. მთავარი ადმინისტრატორის ან საკუთარი როლის შეცვლა აქ შეუძლებელია. როლის მინიჭება პაკეტს არ ააქტიურებს.</p>
    {staff.isError ? <p className="admin-error" role="alert">თანამშრომლების სია ვერ ჩაიტვირთა. განაახლე გვერდი.</p> : !staff.data ? <p role="status">თანამშრომლები იტვირთება…</p> : <>
      <div className="admin-table-scroll"><table className="admin-users-table"><thead><tr><th>მომხმარებელი</th><th>როლი</th><th>დაცვა</th><th>მოქმედება</th></tr></thead><tbody>{staff.data.map(member => <tr key={member.id}>
        <td><strong>{[member.first_name, member.last_name].filter(Boolean).join(' ') || 'თანამშრომელი'}</strong><span>{member.email}</span></td><td>{roleName(member.role)}<span>{member.active ? 'აქტიური' : 'წვდომა გაუქმებულია'}</span></td>
        <td>{member.mfa_ready ? '2FA დაყენებულია' : '2FA — პირველ შესვლაზე'}</td><td><button disabled={member.role === 'owner' || member.id === userId} onClick={() => setTarget({ user: member, member })}>როლის შეცვლა</button></td></tr>)}</tbody></table></div>
      <h2 className="staff-add-title">თანამშრომლის დამატება</h2>
      <label className="admin-search"><Search size={19} /><input aria-label="თანამშრომლის ძებნა" placeholder="მომხმარებლის ელფოსტა ან სახელი" value={search} maxLength={120} onChange={e => setSearch(e.target.value)} /></label>
      {search.trim().length >= 2 && (waiting || found.isPending ? <p role="status">ძიება…</p> : found.isError ? <p role="alert">ძიება ვერ მოხერხდა.</p> : <div className="staff-search-results">{found.data?.items.map(user => <div key={user.id}><span><strong>{[user.first_name, user.last_name].filter(Boolean).join(' ')}</strong><br />{user.email}</span><button disabled={user.id === userId || user.is_owner || !user.profile_exists} onClick={() => setTarget({ user, member: staff.data?.find(s => s.id === user.id) })}>როლის არჩევა</button></div>)}
        {found.data?.total === 0 && <p>მომხმარებელი ვერ მოიძებნა.</p>}{(found.data?.total || 0) > 25 && <p>ნაჩვენებია პირველი 25 შედეგი. დააზუსტე ელფოსტა.</p>}</div>)}
    </>}
    {target && <RoleDialog target={target} onClose={() => setTarget(null)} />}
  </section>;
}
function RoleDialog({ target, onClose }: { target: { user: Target; member?: StaffMember }; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null); const cache = useQueryClient();
  const [role, setRole] = useState<'admin' | 'operator' | 'none'>(target.member?.role === 'admin' ? 'admin' : 'operator');
  const [confirm, setConfirm] = useState(false);
  const mutation = useMutation({ mutationFn: () => adminApi.setStaff(target.user.id, role, target.member?.modified_at || null), retry: false,
    onSuccess: async () => { await cache.invalidateQueries({ queryKey: ['admin'] }); onClose(); } });
  useEffect(() => { const el = dialog.current; el?.showModal(); return () => el?.close(); }, []);
  const code = (mutation.error as { code?: string } | null)?.code;
  return <dialog ref={dialog} className="admin-detail" aria-labelledby="staff-role-title" onCancel={e => { e.preventDefault(); if (!mutation.isPending) onClose(); }}>
    <div className="admin-detail-heading"><h2 id="staff-role-title">როლის მინიჭება</h2><button aria-label="ფანჯრის დახურვა" disabled={mutation.isPending} onClick={onClose}><X size={20} /></button></div>
    <p className="admin-detail-email">{target.user.email}</p>
    <label className="admin-filter">როლი<select disabled={mutation.isPending} value={role} onChange={e => { setRole(e.target.value as typeof role); setConfirm(false); mutation.reset(); }}><option value="operator">ოპერატორი</option><option value="admin">ადმინისტრატორი</option>{target.member?.active && <option value="none">წვდომის გაუქმება</option>}</select></label>
    <p className="admin-note">{role === 'admin' ? 'ეს მომხმარებელი მიიღებს სრულ ადმინისტრაციულ წვდომას, მათ შორის სხვა თანამშრომლების როლების მართვას.' : role === 'operator' ? 'მომხმარებელი მიიღებს მხოლოდ საფორთის ჩატზე წვდომას.' : 'მომხმარებელი ვეღარ ისარგებლებს ადმინისტრატორის პანელით და საფორთის მართვით.'}</p>
    <p className="admin-note">პაროლი და აპლიკაციის პაკეტი არ შეიცვლება. შესასვლელი: hubble.ge/app/#/console-k7m4x9q2</p>
    {!confirm ? <button className="primary" onClick={() => setConfirm(true)}>გაგრძელება</button> : <div className="admin-role-confirm"><p>ადასტურებ: {target.user.email} — {roleName(role)}?</p><button className="primary" disabled={mutation.isPending} onClick={() => mutation.mutate()}>{mutation.isPending ? 'ინახება…' : 'ვადასტურებ'}</button></div>}
    {mutation.isError && <p className="console-error" role="alert">{code === 'PT409' || code === '40001' ? 'როლი უკვე შეიცვალა. დახურე ფანჯარა და განაახლე სია.' : code === '22023' ? 'ანგარიში მიუწვდომელია ან ელფოსტა ჯერ არ არის დადასტურებული.' : 'ცვლილება ვერ შესრულდა. გადაამოწმე შენი ადმინისტრაციული წვდომა.'}</p>}
  </dialog>;
}
