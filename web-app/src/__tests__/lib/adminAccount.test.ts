import { describe, expect, it, vi } from 'vitest';
import { accountAction, AccountError, validateInput, type AccountDeps } from '../../../../supabase/functions/admin-account/core';
const input = { userId: '65000000-0000-4000-8000-000000000001', action: 'profile', expectedEmail: 'old@example.invalid', firstName: ' Name ', lastName: ' Last ', email: 'NEW@example.invalid' };
function deps(): AccountDeps {
  return { authorize: vi.fn(async () => true), prepare: vi.fn(async () => ({ id: 'operation', email: 'database@example.invalid' })), edit: vi.fn(async () => {}), recover: vi.fn(async () => {}), finish: vi.fn(async () => {}) };
}
describe('admin account handler', () => {
  it('denies before any account or email operations without owner assurance', async () => {
    const d = deps(); d.authorize = async () => false;
    expect((await accountAction(input, d)).status).toBe(403);
    expect(d.prepare).not.toHaveBeenCalled(); expect(d.edit).not.toHaveBeenCalled(); expect(d.recover).not.toHaveBeenCalled();
  });
  it('whitelists profile fields and rejects malformed names/email', () => {
    expect(validateInput({ ...input, password: 'ignored', role: 'owner', redirectTo: 'https://invalid' })).toEqual({ ...input, firstName: 'Name', lastName: 'Last', email: 'new@example.invalid' });
    expect(() => validateInput({ ...input, email: 'invalid' })).toThrow();
    expect(() => validateInput({ ...input, firstName: '\n' })).toThrow();
  });
  it('sends recovery only to the reserved server address, with no profile mutation', async () => {
    const d = deps(); const result = await accountAction({ ...input, action: 'recovery', email: 'attacker@example.invalid' }, d);
    expect(result.body).toEqual({ ok: true }); expect(d.recover).toHaveBeenCalledWith('database@example.invalid'); expect(d.edit).not.toHaveBeenCalled();
  });
  it('does not call Auth for a protected or stale account', async () => {
    const d = deps(); d.prepare = async () => { throw new AccountError('protected_or_forbidden', 403); };
    expect((await accountAction(input, d)).status).toBe(403); expect(d.edit).not.toHaveBeenCalled();
  });
  it('records failure and never claims an email was sent after provider rejection', async () => {
    const d = deps(); d.recover = async () => { throw new AccountError('delivery_failed', 503); };
    expect(await accountAction({ ...input, action: 'recovery' }, d)).toEqual({ status: 503, body: { code: 'delivery_failed' } });
    expect(d.finish).toHaveBeenCalledWith('operation', false);
  });
});
