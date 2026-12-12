export type PaymentStatusBucket = 'paid' | 'under_review' | 'pending' | 'rejected' | 'other';

const PAID_STATUSES = new Set(['SUCCESS', 'PAID', 'APPROVED', 'PARTIAL']);

/**
 * Classifies backend transaction statuses without conflating ordinary PENDING
 * (not-submitted / unpaid) with PENDING_VERIFICATION / UNDER_VERIFICATION, and
 * without treating unknown/empty/cancelled statuses as paid.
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
  if (PAID_STATUSES.has(st)) {
    return 'paid';
  }
  return 'other';
}

export function formatPaymentStatusLabel(rawStatus?: string | null): string {
  const raw = String(rawStatus || '').trim();
  const st = raw.toUpperCase();
  const bucket = classifyPaymentStatus(rawStatus);
  if (bucket === 'under_review') return 'Under review';
  if (bucket === 'pending') return 'Pending';
  if (bucket === 'rejected') return st === 'FAILED' ? 'Failed' : 'Rejected';
  if (bucket === 'paid') return st === 'PARTIAL' ? 'Partial Paid' : 'Paid';
  if (!st) return 'Processing';
  return raw
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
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
