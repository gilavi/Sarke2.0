import { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConsoleGate } from './ConsoleGate';
import { ConsoleShell } from './ConsoleShell';
import './console.css';

function InboxSession({ userId, role }: { userId: string; role: 'owner' | 'admin' | 'operator' }) {
  const [cache] = useState(() => new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } }));
  useEffect(() => () => { cache.clear(); }, [cache]);
  return <QueryClientProvider client={cache}><ConsoleShell userId={userId} role={role} /></QueryClientProvider>;
}
export default function SupportConsole() {
  useEffect(() => {
    const tag = document.createElement('meta'); tag.name = 'robots'; tag.content = 'noindex,nofollow';
    document.head.appendChild(tag); const old = document.title; document.title = 'Hubble Console';
    return () => { tag.remove(); document.title = old; };
  }, []);
  return <ConsoleGate>{access => <InboxSession key={`${access.id}:${access.role}`} userId={access.id} role={access.role} />}</ConsoleGate>;
}
