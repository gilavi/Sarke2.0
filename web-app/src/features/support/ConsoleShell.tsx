import { useState } from 'react';
import { LayoutDashboard, Users, MessageCircle, ShieldCheck, Wallet, UserCog } from 'lucide-react';
import { ConsoleInbox } from './ConsoleInbox';
import { AdminOverview, AdminUsers } from './AdminPanel';
import type { UserFilter, StaffRole } from './adminApi';
import { FinancePanel } from './FinancePanel';
import { AdministrationPanel } from './AdministrationPanel';

export function ConsoleShell({ userId, role }: { userId: string; role: StaffRole }) {
  const [section, setSection] = useState<'overview' | 'users' | 'finance' | 'administration' | 'support'>(role !== 'operator' ? 'overview' : 'support');
  const [filter, setFilter] = useState<UserFilter>('all');
  const owner = role === 'owner' || role === 'admin';
  function users(next: UserFilter) { setFilter(next); setSection('users'); }
  const current = owner ? section : 'support';
  return <div className="console-shell">
    <nav className="console-navigation" aria-label="ადმინისტრაციის განყოფილებები">
      <div className="console-nav-label">სამუშაო სივრცე</div>
      {owner && <><button aria-current={current === 'overview' ? 'page' : undefined} onClick={() => setSection('overview')}><LayoutDashboard size={20} /> მიმოხილვა</button>
        <button aria-current={current === 'users' ? 'page' : undefined} onClick={() => users('all')}><Users size={20} /> მომხმარებლები</button>
        <button aria-current={current === 'finance' ? 'page' : undefined} onClick={() => setSection('finance')}><Wallet size={20} /> ფინანსური</button>
        <button aria-current={current === 'administration' ? 'page' : undefined} onClick={() => setSection('administration')}><UserCog size={20} /> ადმინისტრირება</button></>}
      <button aria-current={current === 'support' ? 'page' : undefined} onClick={() => setSection('support')}><MessageCircle size={20} /> საფორთი</button>
      <p className="console-nav-security"><ShieldCheck size={18} /> ორფაქტორიანი დაცვა</p>
    </nav>
    <main className="console-main">
      {current === 'overview' && <AdminOverview onUsers={users} onSupport={() => setSection('support')} />}
      {current === 'users' && <AdminUsers initialFilter={filter} />}
      {current === 'finance' && <FinancePanel />}
      {current === 'administration' && <AdministrationPanel userId={userId} />}
      {current === 'support' && <ConsoleInbox userId={userId} />}
    </main>
  </div>;
}
