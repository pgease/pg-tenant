export type PaymentStatusBucket = 'paid' | 'under_review' | 'pending' | 'rejected';

/**
 * Classifies backend transaction statuses without conflating ordinary PENDING
 * (not-submitted / unpaid) with PENDING_VERIFICATION / UNDER_VERIFICATION.
 */
export function classifyPaymentStatus(rawStatus?: string | null): PaymentStatusBucket {
  const st = String(rawStatus || '').trim().toUpperCase();
  if (st === 'PENDING_VERIFICATION' || st === 'UNDER_VERIFICATION') {
    return 'under_review';
  }
  if (st === 'PENDING') {
    return 'pending';
  }
  if (st === 'REJECTED' || st === 'FAILED') {
    return 'rejected';
  }
  return 'paid';
}

export function formatPaymentStatusLabel(rawStatus?: string | null): string {
  const st = String(rawStatus || '').trim().toUpperCase();
  const bucket = classifyPaymentStatus(rawStatus);
  if (bucket === 'under_review') return 'Under review';
  if (bucket === 'pending') return 'Pending';
  if (bucket === 'rejected') return st === 'FAILED' ? 'Failed' : 'Rejected';
  if (st === 'PARTIAL') return 'Partial Paid';
  return 'Paid';
}

/**
 * Returns formatted payment mode only if the transaction carries an actual mode;
 * never invents a placeholder such as "Online UPI" or "Manual UPI".
 */
export function resolveTransactionModeLabel(tx?: {
  paymentMethod?: string | null;
  method?: string | null;
} | null): string | null {
  const raw = String(tx?.paymentMethod || tx?.method || '').trim();
  if (!raw) return null;
  const lower = raw.toLowerCase();
  if (lower.includes('easebuzz') || lower === 'online') return 'Easebuzz UPI';
  if (lower.includes('cash')) return 'Cash Handover';
  return raw;
}
