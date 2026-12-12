/**
 * Date and Time utilities for PG Ease Tenant Application.
 * Timezone: Asia/Kolkata (IST).
 * Standard display format: dd/mm/yyyy
 */

/**
 * Get current date in Asia/Kolkata timezone formatted as YYYY-MM-DD.
 * Supports adding or subtracting offset in days.
 */
export function getKolkataTodayYYYYMMDD(offsetDays: number = 0, now: Date = new Date()): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = formatter.format(now).split('-').map(Number);
    const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    if (offsetDays !== 0) {
      d.setUTCDate(d.getUTCDate() + offsetDays);
    }
    const year = d.getUTCFullYear();
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  } catch {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().split('T')[0];
  }
}

/**
 * Formats a date string or Date object to "dd/mm/yyyy" in Asia/Kolkata timezone.
 * Returns empty string for null, undefined, or empty values.
 */
export function formatDateToDDMMYYYY(dateVal?: string | Date | null): string {
  if (!dateVal) return '';

  if (typeof dateVal === 'string') {
    const trimmed = dateVal.trim();
    // Fast path for ISO YYYY-MM-DD strings
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const [year, month, day] = trimmed.split('-');
      return `${day}/${month}/${year}`;
    }
  }

  try {
    const date = typeof dateVal === 'string' ? new Date(dateVal) : dateVal;
    if (isNaN(date.getTime())) return '';

    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    }).format(date);
  } catch {
    return '';
  }
}

/**
 * Formats a date string or Date object to "dd/mm/yyyy, hh:mm AM/PM" in Asia/Kolkata timezone.
 */
export function formatDateTimeToDDMMYYYY(dateVal?: string | Date | null): string {
  if (!dateVal) return '—';

  try {
    const date = typeof dateVal === 'string' ? new Date(dateVal) : dateVal;
    if (isNaN(date.getTime())) return '—';

    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    }).format(date);
  } catch {
    return '—';
  }
}

/**
 * Checks if a YYYY-MM-DD date string is strictly in the past (before today in Asia/Kolkata).
 */
export function isPastDateKolkata(dateString: string): boolean {
  if (!dateString) return false;
  const today = getKolkataTodayYYYYMMDD(0);
  return dateString < today;
}

export interface DueDateLabelOptions {
  isPaid?: boolean;
  rentDueDay?: number | string | null;
  now?: Date;
}

export interface DueDateLabelResult {
  text: string;
  isOverdue: boolean;
}

function ordinalSuffix(day: number): string {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return 'th';
  switch (day % 10) {
    case 1:
      return 'st';
    case 2:
      return 'nd';
    case 3:
      return 'rd';
    default:
      return 'th';
  }
}

function toKolkataYYYYMMDD(dateVal?: string | Date | null): { ymd: string; date: Date } | null {
  if (!dateVal) return null;

  if (typeof dateVal === 'string') {
    const trimmed = dateVal.trim();
    if (!trimmed) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const [y, m, d] = trimmed.split('-').map(Number);
      const parsed = new Date(Date.UTC(y, m - 1, d, 0, 0, 0));
      if (isNaN(parsed.getTime())) return null;
      return { ymd: trimmed, date: parsed };
    }
  }

  const date = typeof dateVal === 'string' ? new Date(dateVal) : dateVal;
  if (isNaN(date.getTime())) return null;

  const ymd = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
  return { ymd, date };
}

/**
 * Formats a due date in Asia/Kolkata (IST) for the Payments screen.
 */
export function formatDueDateLabel(
  dateVal?: string | Date | null,
  nowOrOptions?: Date | DueDateLabelOptions,
  maybeOptions?: DueDateLabelOptions,
): DueDateLabelResult {
  const options: DueDateLabelOptions =
    nowOrOptions instanceof Date
      ? { ...maybeOptions, now: nowOrOptions }
      : (nowOrOptions ?? maybeOptions ?? {});
  const now = options.now ?? new Date();
  const isPaid = Boolean(options.isPaid);

  const parsed = toKolkataYYYYMMDD(dateVal);
  if (!parsed) {
    const rawDay = Number(options.rentDueDay);
    const day = Number.isInteger(rawDay) && rawDay >= 1 && rawDay <= 31 ? rawDay : 1;
    return {
      text: `Due on the ${day}${ordinalSuffix(day)} of every month`,
      isOverdue: false,
    };
  }

  const todayYmd = getKolkataTodayYYYYMMDD(0, now);
  const todayYear = todayYmd.slice(0, 4);
  const dueYear = parsed.ymd.slice(0, 4);

  if (parsed.ymd === todayYmd) {
    return { text: 'Due today', isOverdue: false };
  }

  const formattedFull = new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(parsed.date);

  if (parsed.ymd > todayYmd || isPaid) {
    return { text: `Due ${formattedFull}`, isOverdue: false };
  }

  if (dueYear === todayYear) {
    const formattedShort = new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      timeZone: 'Asia/Kolkata',
    }).format(parsed.date);
    return { text: `Overdue since ${formattedShort}`, isOverdue: true };
  }

  return { text: `Overdue since ${formattedFull}`, isOverdue: true };
}
