const GATEWAY_UNAVAILABLE_MSG =
  'Online payment is not available for this PG yet. Please pay your owner directly (UPI / cash) and record it here.';

const KNOWN_ERROR_CODE_MAP: Record<string, string> = {
  GATEWAY_NOT_CONFIGURED: GATEWAY_UNAVAILABLE_MSG,
  NO_USABLE_GATEWAY: GATEWAY_UNAVAILABLE_MSG,
  OWNER_KYC_PENDING:
    'Online payment is not set up by your PG yet. You can pay by UPI or cash and record it here.',
  OWNER_KYC_NOT_STARTED:
    'Online payment is not set up by your PG yet. You can pay by UPI or cash and record it here.',
  OWNER_KYC_REJECTED:
    'Online payment is unavailable right now. Please pay by UPI or cash and record it here.',
  ONLINE_DISABLED_BY_OWNER:
    'Online payment is disabled by your PG owner. Please pay by UPI or cash and record it here.',
  NO_DUES: 'You have no pending dues right now.',
  INVALID_AMOUNT: 'Please enter a valid payment amount.',
  REMINDER_RATE_LIMIT: 'A reminder was already sent recently. Please try again later.',
  INVALID_LINK: 'This payment link is invalid or has expired. Please log in to pay your dues.',
};

const GATEWAY_MESSAGE_PATTERN =
  /no\s+usable\s+(?:payment\s+)?gateway|payment\s+gateway.*not\s+configured|gateway\s+not\s+configured/i;

export const RAW_SERVER_PATTERN =
  /\bproperty\s+\d+|\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b|configured\s+for|undefined|not\s+configured|no\s+usable\s+(?:payment\s+)?gateway|stack\s*trace|ECONNREFUSED|Postgres|TypeError|SyntaxError|\bat\s+[A-Z]/i;

export function mapFriendlyError(
  err: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  const anyErr = err as any;
  const code = String(anyErr?.response?.data?.code || anyErr?.code || '').trim().toUpperCase();
  if (code && KNOWN_ERROR_CODE_MAP[code]) {
    return KNOWN_ERROR_CODE_MAP[code];
  }

  const rawMsg =
    (typeof err === 'string' ? err : anyErr?.response?.data?.message || anyErr?.message) ?? '';
  const msg = Array.isArray(rawMsg) ? rawMsg.join('. ') : String(rawMsg).trim();

  if (GATEWAY_MESSAGE_PATTERN.test(msg)) {
    return GATEWAY_UNAVAILABLE_MSG;
  }

  if (!msg || RAW_SERVER_PATTERN.test(msg)) {
    return fallback;
  }

  // Also check status codes for 5xx/409
  const status = anyErr?.response?.status;
  if (status >= 500) {
    return fallback;
  }

  return msg;
}
