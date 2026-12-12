export interface DueLineInput {
  id: string;
  amount?: number;
  balance?: number | null;
  isPaid?: boolean;
}

export interface PayableSelectionInput {
  rentAmount: number;
  rentPaid: boolean;
  includeRent: boolean;
  securityAmount: number;
  securityPaid: boolean;
  includeSecurity: boolean;
  miscLines: DueLineInput[];
  includeMisc: boolean;
  selectedDueIds: string[];
  miscFallbackAmount: number;
  miscFallbackPaid?: boolean;
}

export interface PayableSelection {
  amount: number;
  itemCount: number;
  rentCounted: boolean;
  securityCounted: boolean;
  miscCounted: boolean;
  payableDueIds: string[];
  miscOutstanding: number;
}

export interface UnpaidSelection {
  includeRent: boolean;
  includeSecurity: boolean;
  includeMisc: boolean;
  selectedDueIds: string[];
}

function finiteNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

/** Amount still owed on one line. Paid lines and zero balances contribute nothing. */
export function lineOutstanding(line: {
  amount?: unknown;
  balance?: unknown;
  isPaid?: boolean;
}): number {
  if (line.isPaid === true) return 0;
  const balance = finiteNumber(line.balance);
  if (balance !== undefined) return Math.max(0, balance);
  return Math.max(0, finiteNumber(line.amount) ?? 0);
}

export function isRentSettled(input: {
  lineIsPaid?: boolean;
  rentDue?: number | null;
}): boolean {
  if (input.lineIsPaid === true) return true;
  return input.rentDue === 0;
}

export function isSecuritySettled(input: {
  flaggedPaid?: boolean;
  lineIsPaid?: boolean;
}): boolean {
  return input.flaggedPaid === true || input.lineIsPaid === true;
}

export function unpaidDueLines<T extends DueLineInput>(lines: T[]): Array<T & { outstanding: number }> {
  return lines
    .map((line) => ({ ...line, outstanding: lineOutstanding(line) }))
    .filter((line) => line.outstanding > 0);
}

export function selectAllUnpaid(input: {
  rentAmount: number;
  rentPaid: boolean;
  securityAmount: number;
  securityPaid: boolean;
  miscLines: DueLineInput[];
  miscFallbackAmount: number;
  miscFallbackPaid?: boolean;
}): UnpaidSelection {
  const unpaid = unpaidDueLines(input.miscLines);
  const fallback = Math.max(0, finiteNumber(input.miscFallbackAmount) ?? 0);
  const includeMisc = unpaid.length > 0
    ? true
    : !input.miscFallbackPaid && fallback > 0;
  return {
    includeRent: !input.rentPaid && Math.max(0, finiteNumber(input.rentAmount) ?? 0) > 0,
    includeSecurity: !input.securityPaid && Math.max(0, finiteNumber(input.securityAmount) ?? 0) > 0,
    includeMisc,
    selectedDueIds: unpaid.map((line) => line.id),
  };
}

/**
 * Selected total. A paid line is ignored even when its checkbox flag is still on
 * (Select All, a stale click, or a settled deposit that is still listed).
 */
export function computePayableSelection(input: PayableSelectionInput): PayableSelection {
  const rentOutstanding = input.rentPaid ? 0 : Math.max(0, finiteNumber(input.rentAmount) ?? 0);
  const securityOutstanding = input.securityPaid ? 0 : Math.max(0, finiteNumber(input.securityAmount) ?? 0);
  const rentCounted = input.includeRent && rentOutstanding > 0;
  const securityCounted = input.includeSecurity && securityOutstanding > 0;

  const unpaid = unpaidDueLines(input.miscLines);
  let miscOutstanding = 0;
  let payableDueIds: string[] = [];

  if (unpaid.length > 0) {
    if (input.includeMisc) {
      const selected = new Set(input.selectedDueIds);
      const chosen = unpaid.filter((line) => selected.has(line.id));
      payableDueIds = chosen.map((line) => line.id);
      miscOutstanding = chosen.reduce((sum, line) => sum + line.outstanding, 0);
    }
  } else if (input.includeMisc && !input.miscFallbackPaid) {
    miscOutstanding = Math.max(0, finiteNumber(input.miscFallbackAmount) ?? 0);
  }

  const miscCounted = miscOutstanding > 0;
  const amount =
    (rentCounted ? rentOutstanding : 0) +
    (securityCounted ? securityOutstanding : 0) +
    miscOutstanding;

  return {
    amount,
    itemCount: (rentCounted ? 1 : 0) + (securityCounted ? 1 : 0) + (miscCounted ? 1 : 0),
    rentCounted,
    securityCounted,
    miscCounted,
    payableDueIds,
    miscOutstanding,
  };
}
