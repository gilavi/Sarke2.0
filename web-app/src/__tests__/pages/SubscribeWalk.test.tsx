import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, fireEvent, waitFor } from '@/test-utils';
vi.mock('@/lib/supabase', () => ({ supabase: { from: vi.fn(), auth: { getSession: vi.fn(), verifyOtp: vi.fn() } } }));
vi.mock('@/lib/checkout', () => ({ checkoutRequest: vi.fn(), redeemCheckout: vi.fn(), appPaymentReturn: vi.fn(() => 'sarke2://payment/fail') }));
import { supabase } from '@/lib/supabase';
import { checkoutRequest, redeemCheckout } from '@/lib/checkout';
import Subscribe from '@/pages/Subscribe';
import SubscribeResult from '@/pages/SubscribeResult';
import { makeBuilder } from '../helpers/supabaseChain';

function renderPage(path: string) {
  return render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/subscribe" element={<Subscribe />} />
    <Route path="/subscribe/success" element={<SubscribeResult />} />
    <Route path="/login" element={<div>login-page</div>} />
  </Routes></MemoryRouter></QueryClientProvider>);
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: { access_token: 'test', user: { id: 'test-user', email: 'test@example.invalid' } } } } as never);
  vi.mocked(supabase.from).mockReturnValue(makeBuilder({ data: { subscription_lifetime: false }, error: null }) as never);
});
describe('checkout authentication and exact price', () => {
  it('does not offer payment for a lifetime account', async () => {
    vi.mocked(supabase.from).mockReturnValue(makeBuilder({ data: { subscription_lifetime: true }, error: null }) as never);
    renderPage('/subscribe');
    expect(await screen.findByText(/მუდმივი სრული წვდომა უკვე აქტიურია/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'გადახდა ₾24.99' })).not.toBeInTheDocument();
    expect(checkoutRequest).not.toHaveBeenCalled();
  });
  it('rejects legacy permanent tokens in the URL', async () => {
    renderPage('/subscribe?at=unsafe&rt=unsafe');
    expect(await screen.findByRole('alert')).toHaveTextContent('სესიის ვადა გავიდა');
    expect(redeemCheckout).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'გადახდა ₾24.99' })).toBeDisabled();
  });
  it('redirects signed-out web users to login', async () => {
    vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: null } } as never);
    renderPage('/subscribe');
    expect(await screen.findByText('login-page')).toBeInTheDocument();
  });
  it('redeems a one-time mobile code and displays 24.99 GEL for 30 days', async () => {
    vi.mocked(redeemCheckout).mockResolvedValue();
    renderPage('/subscribe?mobile=1&code=one-time');
    await waitFor(() => expect(screen.getByRole('button', { name: 'გადახდა ₾24.99' })).toBeEnabled());
    expect(redeemCheckout).toHaveBeenCalledWith('one-time');
    expect(screen.getByText('სრული წვდომა — 30 კალენდარული დღე')).toBeInTheDocument();
    expect(screen.getByText(/ავტომატურად არ ჩამოგეჭრებათ/)).toBeInTheDocument();
  });
  it('keeps payment disabled after an expired handoff', async () => {
    vi.mocked(redeemCheckout).mockRejectedValue(new Error('expired code'));
    renderPage('/subscribe?mobile=1&code=expired');
    expect(await screen.findByRole('alert')).toHaveTextContent('expired code');
    expect(screen.getByRole('button', { name: 'გადახდა ₾24.99' })).toBeDisabled();
  });
  it('shows a retryable error when the bank endpoint fails', async () => {
    vi.mocked(checkoutRequest).mockRejectedValue(new Error('bank unavailable'));
    renderPage('/subscribe?mobile=1');
    const pay = screen.getByRole('button', { name: 'გადახდა ₾24.99' });
    await waitFor(() => expect(pay).toBeEnabled()); fireEvent.click(pay);
    expect(await screen.findByRole('alert')).toHaveTextContent('bank unavailable');
    expect(checkoutRequest).toHaveBeenCalledWith('create-activation-order', { mobile: true, expected_amount_tetri: 2499 });
  });
});
describe('verified return', () => {
  it('does not grant success just because the success URL was opened', async () => {
    renderPage('/subscribe/success');
    expect(await screen.findByText('პროფილის აქტივაცია ვერ მოხერხდა, სცადეთ თავიდან.')).toBeInTheDocument();
    expect(screen.queryByText('პროფილი გააქტიურდა')).not.toBeInTheDocument();
  });
  it('shows success only after server confirmation', async () => {
    vi.mocked(checkoutRequest).mockResolvedValue({ status: 'success' });
    renderPage('/subscribe/success?order=00000000-0000-4000-8000-000000000001');
    expect(await screen.findByText('პროფილი გააქტიურდა')).toBeInTheDocument();
  });
  it('does not grant rejected or refunded payments', async () => {
    vi.mocked(checkoutRequest).mockResolvedValue({ status: 'refunded' });
    renderPage('/subscribe/success?order=00000000-0000-4000-8000-000000000001');
    expect(await screen.findByText('პროფილის აქტივაცია ვერ მოხერხდა, სცადეთ თავიდან.')).toBeInTheDocument();
  });
});
