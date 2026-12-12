import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import jitiFactory from 'jiti';

const jiti = jitiFactory(import.meta.url);
const { parsePgStaffDirectory, handoverRecipientLabel } = await jiti.import('../src/lib/pgStaff.ts');

describe('GET /tenants/me/staff directory (R5-17)', () => {
  it('reads name and role from a staff array', () => {
    const people = parsePgStaffDirectory({
      staff: [
        { name: 'Ramesh Kumar', role: 'Property Owner', phone: '9876543210' },
        { name: 'Anita', designation: 'Warden', mobileContactNumber: '9000000000' },
      ],
    });
    assert.deepEqual(people, [
      { name: 'Ramesh Kumar', role: 'Property Owner' },
      { name: 'Anita', role: 'Warden' },
    ]);
    assert.equal(JSON.stringify(people).includes('9876543210'), false);
    assert.equal(handoverRecipientLabel(people[0]), 'Ramesh Kumar (Property Owner)');
  });

  it('accepts a top-level array, recipients list, and a nested data.staff list', () => {
    assert.deepEqual(parsePgStaffDirectory([{ name: 'Neha', staffRole: 'PG Manager' }]), [
      { name: 'Neha', role: 'PG Manager' },
    ]);
    assert.deepEqual(
      parsePgStaffDirectory({ recipients: [{ id: 'owner:1', name: 'Shivam', role: 'PG Owner' }] }),
      [{ name: 'Shivam', role: 'PG Owner' }],
    );
    assert.deepEqual(parsePgStaffDirectory({ data: { staff: [{ fullName: 'Owner', role: 'Property Owner' }] } }), [
      { name: 'Owner', role: 'Property Owner' },
    ]);
  });

  it('returns an empty list for an empty or unusable payload', () => {
    assert.deepEqual(parsePgStaffDirectory({ staff: [] }), []);
    assert.deepEqual(parsePgStaffDirectory(null), []);
    assert.deepEqual(parsePgStaffDirectory({ staff: [{ phone: '999' }, { name: '   ' }] }), []);
  });

  it('labels the main owner when no role string is present and skips duplicates', () => {
    const people = parsePgStaffDirectory({
      staff: [
        { name: 'Shivam', isMainOwner: true },
        { name: 'Shivam', role: 'PG Owner' },
        { name: 'Caretaker' },
      ],
    });
    assert.deepEqual(people, [
      { name: 'Shivam', role: 'PG Owner' },
      { name: 'Caretaker', role: 'Staff' },
    ]);
  });
});
