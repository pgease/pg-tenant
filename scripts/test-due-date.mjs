import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import jitiFactory from 'jiti';

const jiti = jitiFactory(import.meta.url);
const { formatDueDateLabel, getKolkataTodayYYYYMMDD } = await jiti.import('../src/utils/dateUtils.ts');

describe('formatDueDateLabel (R6-08)', () => {
  const dec12 = new Date('2026-12-12T10:00:00Z'); // 15:30 IST on 2026-12-12

  it('formats future due dates with full short month and year', () => {
    assert.deepEqual(formatDueDateLabel('2027-01-01', dec12), {
      text: 'Due 1 Jan 2027',
      isOverdue: false,
    });
  });

  it('formats today as Due today', () => {
    assert.deepEqual(formatDueDateLabel('2026-12-12', dec12), {
      text: 'Due today',
      isOverdue: false,
    });
  });

  it('formats past unpaid due dates in same year without year', () => {
    assert.deepEqual(formatDueDateLabel('2026-12-01', dec12), {
      text: 'Overdue since 1 Dec',
      isOverdue: true,
    });
  });

  it('formats past unpaid due dates in another year with year', () => {
    assert.deepEqual(formatDueDateLabel('2025-11-19', dec12), {
      text: 'Overdue since 19 Nov 2025',
      isOverdue: true,
    });
  });

  it('handles missing/invalid dates using rentDueDay or 1st fallback', () => {
    assert.deepEqual(formatDueDateLabel(null, { rentDueDay: 5, now: dec12 }), {
      text: 'Due on the 5th of every month',
      isOverdue: false,
    });
    assert.deepEqual(formatDueDateLabel('', { now: dec12 }), {
      text: 'Due on the 1st of every month',
      isOverdue: false,
    });
    assert.deepEqual(formatDueDateLabel('not-a-date', { rentDueDay: 22, now: dec12 }), {
      text: 'Due on the 22nd of every month',
      isOverdue: false,
    });
  });

  it('handles 18:30 UTC (midnight IST next day) boundary accurately', () => {
    const midnightIstDec13 = new Date('2026-12-12T18:30:00Z');
    assert.equal(getKolkataTodayYYYYMMDD(0, midnightIstDec13), '2026-12-13');
    assert.deepEqual(formatDueDateLabel('2026-12-12', midnightIstDec13), {
      text: 'Overdue since 12 Dec',
      isOverdue: true,
    });
  });
});
