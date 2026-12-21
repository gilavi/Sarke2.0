export type AccountInput = { userId: string; action: 'profile' | 'recovery'; expectedEmail: string;
  firstName?: string; lastName?: string; email?: string };
export type Result = { status: number; body: { ok?: boolean; code?: string } };
export type AccountDeps = {
  authorize: () => Promise<boolean>;
  prepare: (input: AccountInput) => Promise<{ id: string; email: string }>;
  edit: (input: AccountInput) => Promise<void>;
  recover: (email: string) => Promise<void>;
  finish: (id: string, success: boolean) => Promise<void>;
};
export class AccountError extends Error {
  constructor(public code: string, public status = 400) { super(code); }
}
export function validateInput(value: unknown): AccountInput {
  const p = value as Partial<AccountInput> | null;
  if (!p || typeof p !== 'object' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(p.userId))
    || !['profile', 'recovery'].includes(String(p.action)) || typeof p.expectedEmail !== 'string' || p.expectedEmail.length > 254)
    throw new AccountError('invalid_input');
  const result: AccountInput = { userId: p.userId!, action: p.action!, expectedEmail: p.expectedEmail };
  if (p.action === 'profile') {
    for (const field of ['firstName', 'lastName'] as const) {
      if (typeof p[field] !== 'string' || !p[field]!.trim() || p[field]!.trim().length > 100 || /[\u0000-\u001f\u007f]/.test(p[field]!))
        throw new AccountError('invalid_input');
      result[field] = p[field]!.trim();
    }
    if (typeof p.email !== 'string' || p.email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email.trim()))
      throw new AccountError('invalid_input');
    result.email = p.email.trim().toLowerCase();
  }
  // Deliberate whitelist: password, role, entitlement, metadata and redirect ignored.
  return result;
}
export async function accountAction(raw: unknown, deps: AccountDeps): Promise<Result> {
  let operation: string | undefined;
  try {
    if (!await deps.authorize()) throw new AccountError('owner_required', 403);
    const input = validateInput(raw);
    const reserved = await deps.prepare(input); operation = reserved.id;
    if (input.action === 'profile') await deps.edit(input);
    else await deps.recover(reserved.email); // The database's current address, never a supplied destination.
    await deps.finish(operation, true);
    return { status: 200, body: { ok: true } };
  } catch (e) {
    if (operation) { try { await deps.finish(operation, false); } catch { /* no sensitive logs */ } }
    const err = e instanceof AccountError ? e : new AccountError('action_failed', 503);
    return { status: err.status, body: { code: err.code } };
  }
}
