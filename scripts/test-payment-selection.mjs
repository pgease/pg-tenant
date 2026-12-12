import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import jitiFactory from 'jiti';

const jiti = jitiFactory(import.meta.url);
const {
  computePayableSelection,
  selectAllUnpaid,
  lineOutstanding,
  isSecuritySettled,
} = await jiti.import('../src/lib/paymentSelection.ts');

const miscLines = [
  { id: 'joining', amount: 199 },
  { id: 'wifi', amount: 50 },
  { id: 'laundry', amount: 66 },
  { id: 'others', amount: 20 },
];

describe('pay sheet ignores settled lines (R5-19)', () => {
  it('does not add an already-paid security deposit to the selected total', () => {
    const selection = computePayableSelection({
      rentAmount: 100,
      rentPaid: false,
      includeRent: true,
      securityAmount: 10,
      securityPaid: true,
      includeSecurity: true,
      miscLines,
      includeMisc: true,
      selectedDueIds: miscLines.map((line) => line.id),
      miscFallbackAmount: 335,
    });

    assert.equal(selection.amount, 435);
    assert.equal(selection.securityCounted, false);
    assert.equal(selection.rentCounted, true);
    assert.equal(selection.miscCounted, true);
    assert.equal(selection.itemCount, 2);
    assert.equal(isSecuritySettled({ flaggedPaid: true, lineIsPaid: false }), true);
  });

  it('Select All skips paid rent, paid security, and paid utility lines', () => {
    const picked = selectAllUnpaid({
      rentAmount: 100,
      rentPaid: true,
      securityAmount: 10,
      securityPaid: true,
      miscLines: [
        { id: 'wifi', amount: 50, isPaid: true, balance: 50 },
        { id: 'laundry', amount: 66, balance: 66 },
      ],
      miscFallbackAmount: 116,
    });

    assert.deepEqual(picked, {
      includeRent: false,
      includeSecurity: false,
      includeMisc: true,
      selectedDueIds: ['laundry'],
    });

    const selection = computePayableSelection({
      rentAmount: 100,
      rentPaid: true,
      includeRent: true,
      securityAmount: 10,
      securityPaid: true,
      includeSecurity: true,
      miscLines: [
        { id: 'wifi', amount: 50, isPaid: true, balance: 50 },
        { id: 'laundry', amount: 66, balance: 40 },
      ],
      includeMisc: true,
      selectedDueIds: ['wifi', 'laundry'],
      miscFallbackAmount: 116,
    });
    assert.equal(selection.amount, 40);
    assert.deepEqual(selection.payableDueIds, ['laundry']);
    assert.equal(lineOutstanding({ amount: 50, balance: 50, isPaid: true }), 0);
  });
});
