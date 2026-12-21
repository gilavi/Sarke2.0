import { useState } from 'react';
import { LayoutDashboard, Users, MessageCircle, ShieldCheck } from 'lucide-react';
import { ConsoleInbox } from './ConsoleInbox';
import { AdminOverview, AdminUsers } from './AdminPanel';
import type { UserFilter } from './adminApi';

export function ConsoleShell({ userId, role }: { userId: string; role: 'owner' | 'operator' }) {
  const [section, setSection] = useState<'overview' | 'users' | 'support'>(role === 'owner' ? 'overview' : 'support');
  const [filter, setFilter] = useState<UserFilter>('all');
  const owner = role === 'owner';
  function users(next: UserFilter) { setFilter(next); setSection('users'); }
  const current = owner ? section : 'support';
  return <div className="console-shell">
    <nav className="console-navigation" aria-label="ადმინისტრაციის განყოფილებები">
      <div className="console-nav-label">სამუშაო სივრცე</div>
      {owner && <><button aria-current={current === 'overview' ? 'page' : undefined} onClick={() => setSection('overview')}><LayoutDashboard size={20} /> მიმოხილვა</button>
        <button aria-current={current === 'users' ? 'page' : undefined} onClick={() => users('all')}><Users size={20} /> მომხმარებლები</button></>}
      <button aria-current={current === 'support' ? 'page' : undefined} onClick={() => setSection('support')}><MessageCircle size={20} /> საფორთი</button>
      <p className="console-nav-security"><ShieldCheck size={18} /> ორფაქტორიანი დაცვა</p>
    </nav>
    <main className="console-main">
      {current === 'overview' && <AdminOverview onUsers={users} onSupport={() => setSection('support')} />}
      {current === 'users' && <AdminUsers initialFilter={filter} />}
      {current === 'support' && <ConsoleInbox userId={userId} />}
    </main>
  </div>;
}
