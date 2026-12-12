import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import jitiFactory from 'jiti';

const jiti = jitiFactory(import.meta.url);
const {
  classifyPaymentStatus,
  formatPaymentStatusLabel,
  resolveTransactionModeLabel,
} = await jiti.import('../src/lib/paymentDisplay.ts');

describe('paymentDisplay honesty rules (R2-12)', () => {
  it('classifies PENDING separately from PENDING_VERIFICATION / UNDER_VERIFICATION', () => {
    assert.equal(classifyPaymentStatus('PENDING'), 'pending');
    assert.equal(formatPaymentStatusLabel('PENDING'), 'Pending');

    assert.equal(classifyPaymentStatus('PENDING_VERIFICATION'), 'under_review');
    assert.equal(formatPaymentStatusLabel('PENDING_VERIFICATION'), 'Under review');

    assert.equal(classifyPaymentStatus('UNDER_VERIFICATION'), 'under_review');
    assert.equal(formatPaymentStatusLabel('UNDER_VERIFICATION'), 'Under review');
  });

  it('returns null instead of inventing Online UPI / Manual UPI when paymentMethod is missing', () => {
    assert.equal(resolveTransactionModeLabel({}), null);
    assert.equal(resolveTransactionModeLabel({ paymentMethod: '', method: null }), null);
    assert.equal(resolveTransactionModeLabel({ paymentMethod: 'easebuzz' }), 'Easebuzz UPI');
    assert.equal(resolveTransactionModeLabel({ paymentMethod: 'CASH' }), 'Cash Handover');
  });
});
