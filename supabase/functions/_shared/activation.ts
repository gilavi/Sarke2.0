/** Pure receipt validation. Redirect parameters are never proof of payment. */
export function verifiedReceipt(receipt: any, order: { id: string; bog_order_id: string; amount_tetri: number; currency: string }) {
  if (receipt.order_id !== order.bog_order_id || receipt.external_order_id !== order.id) throw new Error('Receipt ownership mismatch');
  const units = receipt.purchase_units;
  const requested = Math.round(Number(units?.request_amount) * 100);
  if (requested !== order.amount_tetri || units?.currency_code !== order.currency) throw new Error('Receipt price mismatch');
  const key = receipt.order_status?.key;
  const refund = Number(units?.refund_amount ?? 0);
  const transferred = Math.round(Number(units?.transfer_amount) * 100);
  let status = 'pending';
  if (key === 'refunded' || refund >= order.amount_tetri / 100) status = 'refunded';
  else if (key === 'completed' && transferred === order.amount_tetri && refund === 0) status = 'success';
  else if (['rejected', 'declined', 'expired', 'canceled', 'cancelled'].includes(key)) status = 'failed';
  // Partial refunds do not automatically revoke a whole monthly entitlement.
  return { status, amountTetri: requested, currency: units.currency_code };
}
