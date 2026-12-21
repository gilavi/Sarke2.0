import { beforeEach, describe, expect, it, vi } from 'vitest';
const { mockRpc } = vi.hoisted(() => ({ mockRpc: vi.fn() }));
vi.mock('../../lib/supabase', () => ({ supabase: { rpc: mockRpc } }));
import { PdfLimitReachedError, checkAndIncrementPdfCount } from '../../lib/pdfGate';
beforeEach(() => mockRpc.mockReset());
describe('paid package PDF access', () => {
  it.each([30, 1000, 1000000, 2147483647])('accepts server-confirmed paid access at count %i', async count => {
    const data = { allowed: true, count, limit: null };
    mockRpc.mockResolvedValue({ data, error: null });
    await expect(checkAndIncrementPdfCount('user-1')).resolves.toEqual(data);
    expect(mockRpc).toHaveBeenCalledWith('increment_pdf_count', { user_id: 'user-1' });
  });
  it('requires activation even at zero usage when the server denies access', async () => {
    mockRpc.mockResolvedValue({ data: { allowed: false, count: 0, limit: null, reason: 'activation_required' }, error: null });
    await expect(checkAndIncrementPdfCount('user-1')).rejects.toBeInstanceOf(PdfLimitReachedError);
    await expect(checkAndIncrementPdfCount('user-1')).rejects.toThrow('Profile activation required');
  });
  it.each([null, {}, { allowed: 'true' }])('rejects a malformed server response', async data => {
    mockRpc.mockResolvedValue({ data, error: null });
    await expect(checkAndIncrementPdfCount('user-1')).rejects.toThrow('Invalid package response');
  });
  it('propagates network errors without granting access', async () => {
    const error = new Error('Network down'); mockRpc.mockResolvedValue({ data: null, error });
    await expect(checkAndIncrementPdfCount('user-1')).rejects.toBe(error);
  });
});
