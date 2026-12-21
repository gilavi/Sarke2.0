import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Mail, Pencil } from 'lucide-react';
import { adminApi, type AdminUser, type ProfileEdit } from './adminApi';

const messages: Record<string, string> = {
  owner_required: 'მოქმედებას მთავარი ადმინისტრატორის ორფაქტორიანი ავტორიზაცია სჭირდება.',
  protected_or_forbidden: 'ეს ანგარიში დაცულია ან ცვლილების უფლება აღარ გაქვს.',
  stale_account: 'ელფოსტა უკვე შეიცვალა. დახურე ფანჯარა, განაახლე სია და სცადე თავიდან.',
  rate_limited: 'გაგზავნის ლიმიტი მიღწეულია. მოიცადე და მოგვიანებით სცადე.',
  account_unavailable: 'ანგარიში აღარ არის ხელმისაწვდომი. განაახლე მომხმარებლების სია.',
  email_unavailable: 'ეს ელფოსტა ვერ გამოიყენება. გადაამოწმე მისამართი და სხვა ანგარიშზე ხომ არ არის რეგისტრირებული.',
  update_failed: 'ცვლილება ვერ შეინახა. გადაამოწმე ელფოსტა და ხელახლა სცადე.',
  delivery_failed: 'აღდგენის წერილის გაგზავნა ვერ მოხერხდა. მოგვიანებით სცადე თავიდან.',
  invalid_input: 'შეავსე სახელი, გვარი და სწორი ელფოსტა.',
};
export function UserAccountActions({ user, disabled, onBusy, onUpdated }: {
  user: AdminUser; disabled: boolean; onBusy: (busy: boolean) => void; onUpdated: (fields: ProfileEdit) => void;
}) {
  const [mode, setMode] = useState<'none' | 'edit' | 'confirm' | 'recovery'>('none');
  const [fields, setFields] = useState<ProfileEdit>({ firstName: user.first_name || '', lastName: user.last_name || '', email: user.email || '' });
  const [success, setSuccess] = useState('');
  const mutation = useMutation({
    mutationFn: async (action: 'profile' | 'recovery') => action === 'profile' ? adminApi.edit(user, fields) : adminApi.recover(user),
    retry: false,
    onMutate: () => onBusy(true),
    onSuccess: (_, action) => {
      setMode('none');
      if (action === 'profile') { onUpdated(fields); setSuccess('მონაცემები შენახულია. მომხმარებელი ამ ელფოსტით შეძლებს შესვლას.'); }
      else setSuccess(`აღდგენის წერილის გაგზავნა მოთხოვნილია მისამართზე ${user.email}. მომხმარებელმა შემოსული წერილები და სპამის საქაღალდეც შეამოწმოს.`);
    },
    onSettled: () => onBusy(false),
  });
  if (user.is_owner) return <p className="admin-note">მთავარი ადმინისტრატორის ანგარიში დაცულია — ამ პანელიდან მონაცემების შეცვლა და პაროლის აღდგენა მიუწვდომელია.</p>;
  if (!user.profile_exists || !user.email) return null;
  const blocked = disabled || mutation.isPending;
  const open = (next: 'edit' | 'recovery') => { mutation.reset(); setSuccess(''); setMode(next); setFields({ firstName: user.first_name || '', lastName: user.last_name || '', email: user.email || '' }); };
  return <section className="admin-account-actions">
    <h3>ანგარიშის მართვა</h3>
    {success && <p role="status" className="admin-granted">{success}</p>}
    {mutation.isError && <p role="alert" className="console-error">{messages[mutation.error.message] || 'მოქმედება ვერ დადასტურდა. განაახლე მონაცემები და სცადე თავიდან.'}</p>}
    {mode === 'none' && <div className="admin-account-buttons">
      <button disabled={blocked} onClick={() => open('edit')}><Pencil size={17} /> მონაცემების შეცვლა</button>
      <button disabled={blocked} onClick={() => open('recovery')}><Mail size={17} /> პაროლის აღდგენა</button>
    </div>}
    {mode === 'edit' && <form onSubmit={e => { e.preventDefault(); setFields({ firstName: fields.firstName.trim(), lastName: fields.lastName.trim(), email: fields.email.trim().toLowerCase() }); setMode('confirm'); }}>
      <fieldset disabled={blocked} className="admin-edit-fields">
        <label>სახელი<input required maxLength={100} autoComplete="off" value={fields.firstName} onChange={e => setFields({ ...fields, firstName: e.target.value })} /></label>
        <label>გვარი<input required maxLength={100} autoComplete="off" value={fields.lastName} onChange={e => setFields({ ...fields, lastName: e.target.value })} /></label>
        <label>ელფოსტა<input required type="email" maxLength={254} autoComplete="off" value={fields.email} onChange={e => setFields({ ...fields, email: e.target.value })} /></label>
        <div className="admin-account-buttons"><button type="button" onClick={() => setMode('none')}>გაუქმება</button><button className="primary" type="submit">ცვლილების გადახედვა</button></div>
      </fieldset>
    </form>}
    {mode === 'confirm' && <div className="admin-confirm">
      <h3>შეინახო ცვლილებები?</h3><p>{fields.firstName} {fields.lastName}</p>
      <p>ელფოსტა: <strong>{fields.email}</strong></p>
      {fields.email !== user.email && <p>ძველი მისამართი: {user.email}. შესასვლელი ელფოსტა შეიცვლება დაუყოვნებლივ. გადაამოწმე, რომ ახალი მისამართი ამ მომხმარებელს ეკუთვნის.</p>}
      <div><button disabled={blocked} onClick={() => setMode('edit')}>უკან</button><button disabled={blocked} className="primary" onClick={() => mutation.mutate('profile')}>{mutation.isPending ? 'ინახება…' : 'დიახ, შეინახე'}</button></div>
    </div>}
    {mode === 'recovery' && <div className="admin-confirm">
      <h3>გაიგზავნოს აღდგენის წერილი?</h3><p>მისამართი: <strong>{user.email}</strong>. ახალ პაროლს მომხმარებელი თავად დააყენებს წერილში მიღებული ბმულით.</p>
      <div><button disabled={blocked} onClick={() => setMode('none')}>გაუქმება</button><button disabled={blocked} className="primary" onClick={() => mutation.mutate('recovery')}>{mutation.isPending ? 'იგზავნება…' : 'აღდგენის წერილის გაგზავნა'}</button></div>
    </div>}
  </section>;
}
