import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import jitiFactory from 'jiti';

const jiti = jitiFactory(import.meta.url);
const { mapFriendlyError } = await jiti.import('../src/lib/errorMessages.ts');
const { mapFriendlyError: mapToastError } = await jiti.import('../src/lib/errorMapper.ts');

const EXPECTED_GATEWAY_MSG =
  'Online payment is not available for this PG yet. Please pay your owner directly (UPI / cash) and record it here.';

describe('tenant errorMessages & errorMapper (R2-07)', () => {
  it('maps GATEWAY_NOT_CONFIGURED and NO_USABLE_GATEWAY error codes cleanly', () => {
    assert.equal(
      mapFriendlyError({ response: { data: { code: 'GATEWAY_NOT_CONFIGURED' } } }),
      EXPECTED_GATEWAY_MSG,
    );
    assert.equal(
      mapFriendlyError({ response: { data: { code: 'NO_USABLE_GATEWAY' } } }),
      EXPECTED_GATEWAY_MSG,
    );
  });

  it('maps raw "No usable payment gateway" message without leaking server jargon', () => {
    assert.equal(
      mapFriendlyError({
        response: { data: { message: 'No usable payment gateway configured for property 123' } },
      }),
      EXPECTED_GATEWAY_MSG,
    );
    const toastFriendly = mapToastError({
      response: { data: { message: 'No usable payment gateway' } },
    });
    assert.equal(toastFriendly.message, EXPECTED_GATEWAY_MSG);
  });

  it('falls back safely on raw UUID / Postgres / TypeError server errors', () => {
    assert.equal(
      mapFriendlyError(
        { response: { data: { message: 'Postgres TypeError for property 11111111-1111-1111-1111-111111111111' } } },
        'Friendly fallback',
      ),
      'Friendly fallback',
    );
  });
});
