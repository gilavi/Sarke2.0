export const ACTIVATION_TITLE = 'პროფილის აქტივაცია';
export const ACTIVATION_BODY = 'აპლიკაციით სარგებლობისთვის გთხოვთ გააქტიუროთ თქვენი პროფილი.';
export const ACTIVATION_FAILED = 'პროფილის აქტივაცია ვერ მოხერხდა, სცადეთ თავიდან.';

export function activePackage(status: string | undefined, expiry: string | null | undefined, now = Date.now()) {
  return status === 'active' && !!expiry && Date.parse(expiry) > now;
}
export function daysRemaining(expiry: string | null | undefined, now = Date.now()) {
  return expiry && Number.isFinite(Date.parse(expiry)) ? Math.max(0, Math.ceil((Date.parse(expiry) - now) / 86400000)) : 0;
}
/** Exact navigator route names; nested tabs receive their own boundary. */
export function allowedWithoutPackage(name: string) {
  return ['(tabs)', 'home', 'more', 'profile', 'account-settings', 'terms', 'support', 'index', '+not-found'].includes(name)
    || name === '(auth)' || name.startsWith('(auth)/') || name.startsWith('payment/');
}
/** Mobile display mirror; activationPolicy tests enforce parity with the server offer. */
export const ACTIVATION_PRICE_LABEL = '24.99';

