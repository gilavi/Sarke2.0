import { createClient } from '@supabase/supabase-js';

// Separate, in-memory recovery client: never overwrite the customer or staff session.
const fragment = new URLSearchParams(window.location.hash.slice(1));
const accessToken = fragment.get('access_token');
const refreshToken = fragment.get('refresh_token');
const isRecovery = fragment.get('type') === 'recovery';
window.history.replaceState(null, '', window.location.pathname);
const client = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, flowType: 'implicit' },
});
const status = document.getElementById('status')!;
const error = document.getElementById('error')!;
const form = document.getElementById('recovery-form') as HTMLFormElement;
const button = document.getElementById('submit') as HTMLButtonElement;
const password = document.getElementById('password') as HTMLInputElement;
const confirm = document.getElementById('confirm') as HTMLInputElement;
let ready = false;
function showError(message: string) { error.textContent = message; error.hidden = false; }
async function start() {
  if (!isRecovery || !accessToken || !refreshToken) throw new Error('invalid_link');
  const session = await client.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
  if (session.error || !session.data.session) throw new Error('invalid_link');
  const verified = await client.auth.getUser();
  if (verified.error || !verified.data.user) throw new Error('invalid_link');
  ready = true; form.hidden = false;
  status.textContent = `დააყენე ახალი პაროლი ანგარიშისთვის ${verified.data.user.email || ''}. მინიმუმ 8 სიმბოლო.`;
}
void start().catch(() => {
  status.textContent = 'ბმული არასწორია ან ვადა გაუვიდა.';
  showError('მოითხოვე ახალი აღდგენის წერილი და გახსენი მასში მიღებული ბმული.');
});
form.addEventListener('submit', async event => {
  event.preventDefault(); if (!ready || button.disabled) return;
  error.hidden = true;
  if (password.value.length < 8 || password.value !== confirm.value) { showError('პაროლები უნდა ემთხვეოდეს და მინიმუმ 8 სიმბოლოს შეიცავდეს.'); return; }
  button.disabled = true;
  try {
    const result = await client.auth.updateUser({ password: password.value });
    if (result.error) {
      showError(result.error.code === 'same_password' ? 'ახალი პაროლი ძველისგან განსხვავებული უნდა იყოს.' : 'პაროლი ვერ შეიცვალა. გადაამოწმე კავშირი და სცადე თავიდან; საჭიროებისას მოითხოვე ახალი ბმული.');
      return;
    }
    password.value = ''; confirm.value = ''; ready = false; form.hidden = true;
    status.textContent = 'პაროლი შეცვლილია. შეგიძლია დაბრუნდე აპლიკაციაში და ახალი პაროლით შეხვიდე.';
    await client.auth.signOut({ scope: 'local' });
  } catch { showError('კავშირი ვერ დამყარდა. სცადე თავიდან.'); }
  finally { button.disabled = false; }
});
