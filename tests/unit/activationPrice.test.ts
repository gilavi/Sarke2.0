import { describe, expect, it } from 'vitest';
import { ACTIVATION_PRICE_GEL, ACTIVATION_PRICE_TETRI, ACTIVATION_PRICE_LABEL, moneyToTetri, verifiedReceipt } from '../../supabase/functions/_shared/activation';

const order = { id: 'purchase', bog_order_id: 'bank', amount_tetri: 2499, currency: 'GEL' };
const receipt = (units: Record<string, unknown> = {}, key = 'completed') => ({
  order_id: 'bank', external_order_id: 'purchase', order_status: { key },
  purchase_units: { request_amount: '24.99', transfer_amount: '24.99', refund_amount: '0.00', currency_code: 'GEL', ...units },
});
describe('24.99 GEL package', () => {
  it('uses 2499 integer tetri for storage and 24.99 GEL for bank and display', () => {
    expect(ACTIVATION_PRICE_TETRI).toBe(2499);
    expect(ACTIVATION_PRICE_GEL).toBe(24.99);
    expect(ACTIVATION_PRICE_LABEL).toBe('24.99');
    expect(JSON.parse(JSON.stringify({ amount: ACTIVATION_PRICE_GEL })).amount).toBe(24.99);
  });
  it('parses decimal amounts without rounding fractions of a tetri', () => {
    for (const v of ['24.99', 24.99, '24.9900']) expect(moneyToTetri(v)).toBe(2499);
    expect(moneyToTetri('0.50')).toBe(50);
    expect(moneyToTetri('24.9')).toBe(2490);
    for (const v of [null, undefined, true, '', 'NaN', Infinity, -24.99, '24.985', '24.995', '24,99', '2.499e1']) expect(moneyToTetri(v)).toBeNull();
  });
  it('requires the exact collected price and currency', () => {
    expect(verifiedReceipt(receipt(), order).status).toBe('success');
    for (const amount of ['0.50','24.98','25.00','24.985',null]) expect(() => verifiedReceipt(receipt({request_amount:amount}), order)).toThrow();
    expect(() => verifiedReceipt(receipt({currency_code:'USD'}), order)).toThrow();
    for (const amount of ['0.00','24.98','25.00','24.985',null]) expect(verifiedReceipt(receipt({transfer_amount:amount}), order).status).toBe('pending');
    for (const key of ['created','processing','partial_completed','blocked']) expect(verifiedReceipt(receipt({},key), order).status).toBe('pending');
    expect(() => verifiedReceipt({...receipt(),order_id:'another'}, order)).toThrow();
    expect(() => verifiedReceipt({...receipt(),external_order_id:'another'}, order)).toThrow();
  });
  it('preserves older paid/pending orders and checks refunds against their own price', () => {
    const old = {...order,amount_tetri:50};
    expect(verifiedReceipt(receipt({request_amount:'0.50',transfer_amount:'0.50'}), old).status).toBe('success');
    expect(verifiedReceipt(receipt({refund_amount:'24.99'}), order).status).toBe('refunded');
    expect(verifiedReceipt(receipt({refund_amount:'0.50'}), order).status).toBe('pending');
    expect(() => verifiedReceipt(receipt({refund_amount:'0.001'}), order)).toThrow();
    expect(verifiedReceipt(receipt({},'rejected'), order).status).toBe('failed');
  });
});
