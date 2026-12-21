import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConsoleShell } from '@/features/support/ConsoleShell';
import { AdminUsers } from '@/features/support/AdminPanel';
import type { AdminUser } from '@/features/support/adminApi';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/features/support/consoleClient', () => ({ consoleClient: { rpc } }));
vi.mock('@/features/support/ConsoleInbox', () => ({ ConsoleInbox: () => <div>Support inbox fixture</div> }));
const user: AdminUser = { id: 'customer-id', email: 'customer@example.invalid', first_name: 'სატესტო', last_name: 'მომხმარებელი',
  created_at: '2026-12-01T10:00:00Z', subscription_status: 'free', expires_at: null, lifetime: false, access_active: false,
  profile_exists: true, is_owner: false, granted_at: null };
function mount(element: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{element}</QueryClientProvider>);
}
beforeEach(() => {
  cleanup(); rpc.mockReset();
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  rpc.mockImplementation(async (name: string) => name === 'admin_users'
    ? { data: { items: [user], total: 1, as_of: '2026-12-21T10:00:00Z' }, error: null }
    : { data: { total: 5, active: 2, inactive: 3, lifetime: 1, monthly_active: 1, registered_30_days: 5, unread_chats: 0, as_of: '2026-12-21T10:00:00Z' }, error: null });
});
describe('owner administration', () => {
  it('does not mount administrative data or controls for an operator', () => {
    mount(<ConsoleShell userId="operator" role="operator" />);
    expect(screen.getByText('Support inbox fixture')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'მომხმარებლები' })).not.toBeInTheDocument();
    expect(rpc).not.toHaveBeenCalled();
  });
  it('opens the owner overview and follows the inactive-user filter', async () => {
    mount(<ConsoleShell userId="owner" role="owner" />);
    fireEvent.click(await screen.findByRole('button', { name: /არააქტიური პაკეტი/ }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('admin_users', { p_search: '', p_filter: 'inactive', p_offset: 0, p_limit: 25 }));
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
    expect(rpc.mock.calls.filter(([name]) => name === 'admin_users').length).toBeGreaterThan(1);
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
});
