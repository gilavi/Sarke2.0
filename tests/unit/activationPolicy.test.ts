import { describe, expect, it } from 'vitest';
import { activePackage, allowedWithoutPackage, daysRemaining, ACTIVATION_PRICE_LABEL } from '../../features/activation/policy';
import { verifiedReceipt, ACTIVATION_PRICE_LABEL as SERVER_PRICE_LABEL } from '../../supabase/functions/_shared/activation';

const now = Date.parse('2026-12-17T10:00:00Z');
const future = '2027-01-16T10:00:00Z';
describe('package access', () => {
  it('displays the exact current server price without importing server-only files into Metro', () => {
    expect(ACTIVATION_PRICE_LABEL).toBe(SERVER_PRICE_LABEL);
  });
  it('requires active status and a strictly future, valid expiry', () => {
    expect(activePackage('active', future, now)).toBe(true);
    for (const expiry of [null, '', 'invalid', '2026-12-17T10:00:00Z', '2026-12-16T10:00:00Z']) expect(activePackage('active', expiry, now)).toBe(false);
    for (const status of ['free', 'expired', undefined]) expect(activePackage(status, future, now)).toBe(false);
  });
  it('reports 30 calendar days, rounds partial days up and never returns negatives', () => {
    expect(daysRemaining(future, now)).toBe(30);
    expect(daysRemaining(future, Date.parse(future) - 1000)).toBe(1);
    expect(daysRemaining(future, Date.parse(future))).toBe(0);
    expect(daysRemaining('invalid', now)).toBe(0);
  });
  it('allows only browsing/settings/auth/payment routes', () => {
    for (const path of ['(tabs)', 'home', 'more', 'profile', 'account-settings', 'terms', '(auth)/login', 'payment/[result]']) expect(allowedWithoutPackage(path)).toBe(true);
    for (const path of ['projects', 'regulations', 'calendar', 'history', 'drafts', 'project/[id]', 'inspection/new', 'home-action', 'profile/evil']) expect(allowedWithoutPackage(path)).toBe(false);
  });
});

const order = { id: 'purchase-a', bog_order_id: 'bank-a', amount_tetri: 50, currency: 'GEL' };
const receipt = () => ({ order_id: 'bank-a', external_order_id: 'purchase-a', order_status: { key: 'completed' }, purchase_units: { request_amount: '0.50', transfer_amount: '0.50', refund_amount: '0.00', currency_code: 'GEL' } });
describe('bank receipt verification', () => {
  it('accepts only matching bank order, purchase, price, currency and captured amount', () => {
    expect(verifiedReceipt(receipt(), order).status).toBe('success');
    expect(() => verifiedReceipt({ ...receipt(), external_order_id: 'someone-else' }, order)).toThrow();
    expect(() => verifiedReceipt({ ...receipt(), order_id: 'another-bank-order' }, order)).toThrow();
    for (const units of [{ request_amount: '0.01' }, { currency_code: 'USD' }, { request_amount: undefined }]) {
      expect(() => verifiedReceipt({ ...receipt(), purchase_units: { ...receipt().purchase_units, ...units } }, order)).toThrow();
    }
  });
  it('never grants on uncollected money or partial refund', () => {
    for (const units of [{ transfer_amount: '0.00' }, { refund_amount: '0.10' }]) expect(verifiedReceipt({ ...receipt(), purchase_units: { ...receipt().purchase_units, ...units } }, order).status).toBe('pending');
  });
  it('recognizes full refunds and failures without a grant', () => {
    expect(verifiedReceipt({ ...receipt(), purchase_units: { ...receipt().purchase_units, refund_amount: '0.50' } }, order).status).toBe('refunded');
    expect(verifiedReceipt({ ...receipt(), order_status: { key: 'rejected' } }, order).status).toBe('failed');
  });
});
