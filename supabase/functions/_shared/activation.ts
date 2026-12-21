import offer from './activation-price.json' with { type: 'json' };

/** Current offer; integer tetri is the canonical price, shared with checkout UI. */
export const ACTIVATION_PRICE_TETRI = offer.amount_tetri;
export const ACTIVATION_PRICE_GEL = ACTIVATION_PRICE_TETRI / 100;
export const ACTIVATION_PRICE_LABEL = ACTIVATION_PRICE_GEL.toFixed(2);

/** Parse bank decimal amounts exactly; never round a fractional tetri into a payment. */
export function moneyToTetri(value: unknown): number | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const match = /^(\d+)(?:\.(\d{1,2})0*)?$/.exec(String(value));
  if (!match) return null;
  const tetri = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return Number.isSafeInteger(tetri) ? tetri : null;
}

/** Pure receipt validation against the order's ORIGINAL price, including older orders. */
export function verifiedReceipt(receipt: any, order: { id: string; bog_order_id: string; amount_tetri: number; currency: string }) {
  if (receipt.order_id !== order.bog_order_id || receipt.external_order_id !== order.id) throw new Error('Receipt ownership mismatch');
  const units = receipt.purchase_units;
  const requested = moneyToTetri(units?.request_amount);
  if (requested !== order.amount_tetri || units?.currency_code !== order.currency) throw new Error('Receipt price mismatch');
  const key = receipt.order_status?.key;
  const refund = moneyToTetri(units?.refund_amount ?? 0);
  if (refund === null) throw new Error('Invalid refund amount');
  const transferred = moneyToTetri(units?.transfer_amount);
  let status = 'pending';
  if (key === 'refunded' || refund >= order.amount_tetri) status = 'refunded';
  else if (key === 'completed' && transferred === order.amount_tetri && refund === 0) status = 'success';
  else if (['rejected', 'declined', 'expired', 'canceled', 'cancelled'].includes(key)) status = 'failed';
  // Partial refunds do not automatically revoke a whole monthly entitlement.
  return { status, amountTetri: requested, currency: units.currency_code };
}
