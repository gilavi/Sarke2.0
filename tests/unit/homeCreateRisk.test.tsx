import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ save: vi.fn(), invalidate: vi.fn(), success: vi.fn(), error: vi.fn(), signedIn: true }));
vi.mock('expo-crypto', () => ({ randomUUID: () => 'new-draft' }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('../../lib/session', () => ({ useSession: () => ({ state: mocks.signedIn
  ? { status: 'signedIn', session: { user: { id: 'owner' } } } : { status: 'signedOut' } }) }));
vi.mock('../../lib/toast', () => ({ useToast: () => mocks }));
vi.mock('../../lib/outbox', () => ({ saveRecordThroughOutbox: mocks.save }));
vi.mock('../../lib/apiHooks', () => ({ invalidateRecordLists: mocks.invalidate, qk: { riskAssessment: { byId: (id: string) => ['risk', id] } } }));
vi.mock('../../lib/errorMap', () => ({ friendlyError: (_: unknown, fallback: string) => fallback }));
import { useCreateRiskAssessment } from '../../features/risk-assessment/useCreateRiskAssessment';

beforeEach(() => { vi.clearAllMocks(); mocks.signedIn = true; mocks.save.mockResolvedValue({ queued: false }); });
afterEach(cleanup);
describe('Home / project risk draft creation', () => {
  it.each(['risk_assessment', 'ppe_determination'] as const)('seeds the selected project and %s type for offline editing', async docType => {
    mocks.save.mockResolvedValue({ queued: true });
    const { result } = renderHook(() => useCreateRiskAssessment());
    let id: string | null | undefined;
    await act(async () => { id = await result.current.create('project-2', docType); });
    expect(id).toBe('new-draft');
    expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ entity: 'risk_assessment', mode: 'create',
      payload: { id: 'new-draft', projectId: 'project-2', docType },
      optimistic: expect.objectContaining({ projectId: 'project-2', docType, userId: 'owner', status: 'draft' }),
    }));
    expect(mocks.success).toHaveBeenCalledWith('components.savedOffline');
    expect(mocks.invalidate).toHaveBeenCalledOnce();
  });
  it('blocks rapid double taps until the first outbox write settles', async () => {
    let resolve!: (value: { queued: boolean }) => void;
    mocks.save.mockImplementation(() => new Promise(done => { resolve = done; }));
    const { result } = renderHook(() => useCreateRiskAssessment());
    await act(async () => {
      const first = result.current.create('p', 'risk_assessment');
      expect(await result.current.create('p', 'risk_assessment')).toBeNull();
      resolve({ queued: false });
      await first;
    });
    expect(mocks.save).toHaveBeenCalledOnce();
  });
  it('keeps the picker available after failure and allows retry', async () => {
    mocks.save.mockRejectedValueOnce(new Error('offline storage failed'));
    const { result } = renderHook(() => useCreateRiskAssessment());
    await act(async () => { expect(await result.current.create('p', 'ppe_determination')).toBeNull(); });
    expect(result.current.creating).toBe(false);
    expect(mocks.error).toHaveBeenCalledOnce();
    await act(async () => { expect(await result.current.create('p', 'ppe_determination')).toBe('new-draft'); });
  });
  it('does not create ownerless drafts after sign-out', async () => {
    mocks.signedIn = false;
    const { result } = renderHook(() => useCreateRiskAssessment());
    await act(async () => { expect(await result.current.create('p', 'risk_assessment')).toBeNull(); });
    expect(mocks.save).not.toHaveBeenCalled();
  });
});
