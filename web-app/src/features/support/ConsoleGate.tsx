import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ShieldCheck, LockKeyhole, LogOut } from 'lucide-react';
import { consoleClient as client } from './consoleClient';

type Access = { id: string; role: 'owner' | 'admin' | 'operator' };
export function ConsoleGate({ children }: { children: (access: Access) => ReactNode }) {
  const [step, setStep] = useState<'loading' | 'login' | 'denied' | 'mfa' | 'ready'>('loading');
  const [access, setAccess] = useState<Access | null>(null);
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [factor, setFactor] = useState(''); const [qr, setQr] = useState(''); const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function check() {
    const { data: { user }, error: authError } = await client.auth.getUser();
    if (authError || !user) { setStep('login'); setAccess(null); return; }
    const membership = await client.from('support_staff').select('role,active').eq('id', user.id).maybeSingle();
    if (membership.error) throw membership.error;
    if (!membership.data?.active || !['owner', 'admin', 'operator'].includes(membership.data.role)) { setStep('denied'); setAccess(null); return; }
    const a = { id: user.id, role: membership.data.role } as Access;
    setAccess(a);
    const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (assurance.error) throw assurance.error;
    if (assurance.data.currentLevel === 'aal2') {
      const server = await client.rpc('support_is_staff');
      if (server.error) throw server.error;
      setQr(''); setStep(server.data === true ? 'ready' : 'denied'); return;
    }
    const factors = await client.auth.mfa.listFactors();
    if (factors.error) throw factors.error;
    setFactor(factors.data.totp.find(f => f.status === 'verified')?.id ?? '');
    setStep('mfa');
  }
  useEffect(() => { void check().catch(() => { setError('წვდომის შემოწმება ვერ მოხერხდა.'); setStep('login'); }); }, []);
  useEffect(() => {
    if (step !== 'ready') return;
    let lastActivity = Date.now();
    const touch = () => { lastActivity = Date.now(); };
    window.addEventListener('pointerdown', touch); window.addEventListener('keydown', touch);
    const timer = window.setInterval(() => {
      if (Date.now() - lastActivity > 15 * 60_000) void logout();
      else void check().catch(() => { setStep('loading'); setError('კავშირი შეწყდა. განაახლე გვერდი.'); });
    }, 30_000);
    return () => { clearInterval(timer); window.removeEventListener('pointerdown', touch); window.removeEventListener('keydown', touch); };
  }, [step]);
  async function logout() {
    setStep('loading'); setAccess(null); setQr(''); setCode(''); setPassword('');
    await client.auth.signOut({ scope: 'local' }); setStep('login');
  }
  async function login(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try { const r = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (r.error) throw r.error; setPassword(''); await check();
    } catch { setError('შესვლა ვერ მოხერხდა. გადაამოწმე ელფოსტა და პაროლი.'); }
    finally { setBusy(false); }
  }
  async function enroll() {
    setBusy(true); setError('');
    try {
      const existing = await client.auth.mfa.listFactors();
      if (existing.error) throw existing.error;
      for (const f of existing.data.all.filter(f => f.status === 'unverified' && f.factor_type === 'totp')) {
        const removed = await client.auth.mfa.unenroll({ factorId: f.id }); if (removed.error) throw removed.error;
      }
      const r = await client.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Hubble Console' });
      if (r.error) throw r.error; setFactor(r.data.id); setQr(r.data.totp.qr_code);
    } catch { setError('ორფაქტორიანი დაცვის დაყენება ვერ მოხერხდა. სცადე ხელახლა.'); }
    finally { setBusy(false); }
  }
  async function verify(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const r = await client.auth.mfa.challengeAndVerify({ factorId: factor, code });
      if (r.error) throw r.error; setCode(''); setQr(''); await check();
    } catch { setError('კოდი არასწორია ან ვადა გაუვიდა. სცადე ახალი კოდი.'); }
    finally { setBusy(false); }
  }
  if (step === 'ready' && access) return <div className="support-console">
    <header className="console-top"><span><ShieldCheck size={22} /> HUBBLE <b>CONSOLE</b></span>
      <span className="console-role">{access.role === 'owner' ? 'მთავარი ადმინისტრატორი' : access.role === 'admin' ? 'ადმინისტრატორი' : 'ოპერატორი'} · 2FA</span>
      <button onClick={() => void logout()}><LogOut size={18} /> გამოსვლა</button></header>
    {children(access)}</div>;
  return <main className="support-console console-auth"><section className="console-auth-card">
    <ShieldCheck size={42} /><p className="console-eyebrow">HUBBLE CONSOLE</p><h1>დაცული ადმინისტრაცია</h1>
    {step === 'loading' && <p>წვდომის შემოწმება…</p>}
    {step === 'login' && <form onSubmit={login}>
      <label>ელფოსტა<input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required /></label>
      <label>პაროლი<input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required /></label>
      <button className="primary" disabled={busy}><LockKeyhole size={18} /> შესვლა</button></form>}
    {step === 'denied' && <p>ამ ანგარიშს ადმინისტრაციაზე წვდომა არ აქვს.</p>}
    {step === 'mfa' && <><h2>ორფაქტორიანი დადასტურება</h2>
      {!factor && <><p>დაამატე Hubble შენს ავთენტიკატორის აპში. შემდეგ ყოველი ახალი შესვლისას დაგჭირდება ექვსნიშნა კოდი.</p>
        <button className="primary" disabled={busy} onClick={() => void enroll()}>დაცვის დაყენება</button></>}
      {qr && <><img className="console-qr" src={qr} alt="Hubble-ის ორფაქტორიანი ავტორიზაციის QR" /><p>დაასკანერე QR ავთენტიკატორის აპით. QR სხვას არ გაუზიარო.</p></>}
      {factor && <form onSubmit={verify}><label>ავთენტიკატორის კოდი<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} required /></label>
        <button className="primary" disabled={busy || code.length !== 6}>დადასტურება</button></form>}</>}
    {error && <p role="alert" className="console-error">{error}</p>}
    {(step === 'denied' || step === 'mfa') && <button onClick={() => void logout()}>სხვა ანგარიშით შესვლა</button>}
  </section></main>;
}
