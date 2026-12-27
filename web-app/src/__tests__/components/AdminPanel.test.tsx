import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConsoleShell } from '@/features/support/ConsoleShell';
import { AdminUsers } from '@/features/support/AdminPanel';
import type { AdminUser } from '@/features/support/adminApi';

const { rpc, invoke } = vi.hoisted(() => ({ rpc: vi.fn(), invoke: vi.fn() }));
vi.mock('@/features/support/consoleClient', () => ({ consoleClient: { rpc, functions: { invoke } } }));
vi.mock('@/features/support/ConsoleInbox', () => ({ ConsoleInbox: () => <div>Support inbox fixture</div> }));
const user: AdminUser = { id: 'customer-id', email: 'customer@example.invalid', first_name: 'სატესტო', last_name: 'მომხმარებელი',
  created_at: '2026-12-01T10:00:00Z', subscription_status: 'free', expires_at: null, lifetime: false, access_active: false,
  profile_exists: true, is_owner: false, granted_at: null };
function mount(element: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{element}</QueryClientProvider>);
}
beforeEach(() => {
  cleanup(); rpc.mockReset(); invoke.mockReset(); invoke.mockResolvedValue({ data: { ok: true }, error: null });
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  rpc.mockImplementation(async (name: string) => name === 'admin_users_filtered'
    ? { data: { items: [user], total: 1, as_of: '2026-12-21T10:00:00Z' }, error: null }
    : { data: { total: 5, active: 2, inactive: 3, lifetime: 1, monthly_active: 1, registered_30_days: 5, unread_chats: 0, deleted_accounts: 3, deletion_tracking_started_at: '2026-12-21T10:00:00Z', as_of: '2026-12-21T10:00:00Z' }, error: null });
});
describe('owner administration', () => {
  it('requires review before changing email and uses the saved address for recovery', async () => {
    mount(<AdminUsers initialFilter="all" />);
    fireEvent.click(await screen.findByRole('button', { name: 'დეტალები: customer@example.invalid' }));
    fireEvent.click(screen.getByRole('button', { name: 'მონაცემების შეცვლა' }));
    fireEvent.change(screen.getByLabelText('სახელი'), { target: { value: 'ახალი' } });
    fireEvent.change(screen.getByLabelText('ელფოსტა'), { target: { value: 'NEW@example.invalid' } });
    fireEvent.click(screen.getByRole('button', { name: 'ცვლილების გადახედვა' }));
    expect(invoke).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toHaveTextContent('ძველი მისამართი: customer@example.invalid');
    fireEvent.click(screen.getByRole('button', { name: 'დიახ, შეინახე' }));
    await screen.findByText(/მონაცემები შენახულია/);
    expect(invoke).toHaveBeenCalledWith('admin-account', { body: { userId: user.id, expectedEmail: user.email, action: 'profile', firstName: 'ახალი', lastName: user.last_name, email: 'new@example.invalid' } });
    fireEvent.click(screen.getByRole('button', { name: 'პაროლის აღდგენა' }));
    fireEvent.click(screen.getByRole('button', { name: 'აღდგენის წერილის გაგზავნა' }));
    await screen.findByText(/აღდგენის წერილის გაგზავნა მოთხოვნილია/);
    expect(invoke).toHaveBeenLastCalledWith('admin-account', { body: { userId: user.id, expectedEmail: 'new@example.invalid', action: 'recovery' } });
  });
  it('cancels recovery without sending and shows provider failures truthfully', async () => {
    mount(<AdminUsers initialFilter="all" />);
    fireEvent.click(await screen.findByRole('button', { name: 'დეტალები: customer@example.invalid' }));
    fireEvent.click(screen.getByRole('button', { name: 'პაროლის აღდგენა' }));
    fireEvent.click(screen.getByRole('button', { name: 'გაუქმება' }));
    expect(invoke).not.toHaveBeenCalled();
    invoke.mockResolvedValue({ data: null, error: { context: { json: async () => ({ code: 'delivery_failed' }) } } });
    fireEvent.click(screen.getByRole('button', { name: 'პაროლის აღდგენა' }));
    fireEvent.click(screen.getByRole('button', { name: 'აღდგენის წერილის გაგზავნა' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('გაგზავნა ვერ მოხერხდა');
    expect(screen.queryByText(/აღდგენის წერილის გაგზავნა მოთხოვნილია/)).not.toBeInTheDocument();
  });
  it('does not expose edit or recovery controls for the principal owner', async () => {
    rpc.mockResolvedValue({ data: { items: [{ ...user, is_owner: true, lifetime: true }], total: 1 }, error: null });
    mount(<AdminUsers initialFilter="all" />);
    fireEvent.click(await screen.findByRole('button', { name: 'დეტალები: customer@example.invalid' }));
    expect(screen.queryByRole('button', { name: 'მონაცემების შეცვლა' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'პაროლის აღდგენა' })).not.toBeInTheDocument();
  });
  it('does not mount administrative data or controls for an operator', () => {
    mount(<ConsoleShell userId="operator" role="operator" />);
    expect(screen.getByText('Support inbox fixture')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'მომხმარებლები' })).not.toBeInTheDocument();
    expect(rpc).not.toHaveBeenCalled();
  });
  it('opens the owner overview and follows the inactive-user filter', async () => {
    mount(<ConsoleShell userId="owner" role="owner" />);
    fireEvent.click(await screen.findByRole('button', { name: /არააქტიური პაკეტი/ }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('admin_users_filtered', { p_search: '', p_filter: 'inactive', p_from: null, p_to: null, p_sort: 'newest', p_offset: 0, p_limit: 25 }));
  });
  it('requires explicit confirmation and cancels without granting', async () => {
    mount(<AdminUsers initialFilter="all" />);
    fireEvent.click(await screen.findByRole('button', { name: 'დეტალები: customer@example.invalid' }));
    fireEvent.click(screen.getByRole('button', { name: 'უვადო წვდომის მინიჭება' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('customer@example.invalid');
    fireEvent.click(screen.getByRole('button', { name: 'გაუქმება' }));
    expect(rpc.mock.calls.some(([name]) => name === 'admin_grant_lifetime')).toBe(false);
  });
  it('grants only the selected ID, then refreshes administrative queries', async () => {
    mount(<AdminUsers initialFilter="all" />);
    fireEvent.click(await screen.findByRole('button', { name: 'დეტალები: customer@example.invalid' }));
    fireEvent.click(screen.getByRole('button', { name: 'უვადო წვდომის მინიჭება' }));
    fireEvent.click(screen.getByRole('button', { name: 'დიახ, მიანიჭე უვადოდ' }));
    await screen.findByText('უვადო სრული წვდომა მინიჭებულია.');
    expect(rpc).toHaveBeenCalledWith('admin_grant_lifetime', { p_user: 'customer-id' });
    expect(rpc.mock.calls.filter(([name]) => name === 'admin_users_filtered').length).toBeGreaterThan(1);
  });
  it('does not show success when the server rejects the grant', async () => {
    const base = rpc.getMockImplementation()!;
    rpc.mockImplementation((name, args) => name === 'admin_grant_lifetime' ? Promise.resolve({ data: null, error: { code: '42501' } }) : base(name, args));
    mount(<AdminUsers initialFilter="all" />);
    fireEvent.click(await screen.findByRole('button', { name: 'დეტალები: customer@example.invalid' }));
    fireEvent.click(screen.getByRole('button', { name: 'უვადო წვდომის მინიჭება' }));
    fireEvent.click(screen.getByRole('button', { name: 'დიახ, მიანიჭე უვადოდ' }));
    await screen.findByRole('alert');
    expect(screen.queryByText('უვადო სრული წვდომა მინიჭებულია.')).not.toBeInTheDocument();
  });
  it('schedules free access only after confirming valid dates for the selected account', async () => {
    const previous = rpc.getMockImplementation()!;
    rpc.mockImplementation((name, args) => name === 'admin_grant_timed_access'
      ? Promise.resolve({ data: { gift_starts_on: '2099-01-05', gift_ends_on: '2099-01-10',
        gift_status: 'scheduled', expires_at: null, subscription_status: 'free', access_active: false }, error: null })
      : previous(name, args));
    mount(<AdminUsers initialFilter="all" />);
    fireEvent.click(await screen.findByRole('button', { name: 'დეტალები: customer@example.invalid' }));
    fireEvent.click(screen.getByRole('button', { name: 'უფასო წვდომის მინიჭება' }));
    const confirm = screen.getByRole('button', { name: 'პერიოდის დადასტურება' });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText('დაწყების თარიღი'), { target: { value: '2099-01-05' } });
    fireEvent.change(screen.getByLabelText('დასრულების თარიღი'), { target: { value: '2099-01-04' } });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText('დასრულების თარიღი'), { target: { value: '2099-01-10' } });
    expect(confirm).toBeEnabled();
    expect(rpc.mock.calls.some(([name]) => name === 'admin_grant_timed_access')).toBe(false);
    fireEvent.click(confirm);
    await screen.findByText('უფასო წვდომის პერიოდი შენახულია.');
    expect(rpc).toHaveBeenCalledWith('admin_grant_timed_access', {
      p_user: 'customer-id', p_from: '2099-01-05', p_to: '2099-01-10', p_expected_from: null, p_expected_to: null,
    });
    expect(screen.getByRole('dialog')).toHaveTextContent('დაგეგმილია');
  });

  it('shows registration in Tbilisi time and combines then clears directory filters', async () => {
    mount(<AdminUsers initialFilter="all" />);
    expect(await screen.findByText('01.12.2026 · 14:00')).toHaveAttribute('datetime', user.created_at);
    fireEvent.change(screen.getByLabelText('რეგისტრაცია — დან'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('რეგისტრაცია — მდე'), { target: { value: '2026-12-21' } });
    fireEvent.change(screen.getByLabelText('პაკეტი'), { target: { value: 'expiring' } });
    fireEvent.change(screen.getByLabelText('დალაგება'), { target: { value: 'oldest' } });
    await waitFor(() => expect(rpc).toHaveBeenLastCalledWith('admin_users_filtered', {
      p_search: '', p_filter: 'expiring', p_from: '2026-12-01', p_to: '2026-12-21', p_sort: 'oldest', p_offset: 0, p_limit: 25,
    }));
    fireEvent.click(screen.getByRole('button', { name: 'ფილტრების გასუფთავება' }));
    await waitFor(() => expect(rpc).toHaveBeenLastCalledWith('admin_users_filtered', {
      p_search: '', p_filter: 'all', p_from: null, p_to: null, p_sort: 'newest', p_offset: 0, p_limit: 25,
    }));
  });
});
