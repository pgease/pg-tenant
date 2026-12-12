/**
 * Tenant-safe staff directory for cash handover.
 * GET /tenants/me/staff returns name + role only (no phone numbers).
 */

export interface PgStaffOption {
  name: string;
  role: string;
}

const NAME_KEYS = ['name', 'fullName', 'staffName'] as const;
const ROLE_KEYS = ['role', 'designation', 'staffRole', 'title'] as const;

function readString(record: Record<string, unknown>, keys: readonly string[]): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

function extractRows(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  const record = payload as Record<string, unknown>;
  for (const key of ['recipients', 'staff', 'members', 'items'] as const) {
    if (Array.isArray(record[key])) return record[key] as unknown[];
  }
  const data = record.data;
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') {
    const nested = data as Record<string, unknown>;
    for (const key of ['recipients', 'staff'] as const) {
      if (Array.isArray(nested[key])) return nested[key] as unknown[];
    }
  }
  return [];
}

/**
 * Normalises the handover staff payload into name + role.
 * Phone, email, and other fields are dropped so the pay sheet cannot show them.
 */
export function parsePgStaffDirectory(payload: unknown): PgStaffOption[] {
  const seen = new Set<string>();
  const people: PgStaffOption[] = [];

  for (const row of extractRows(payload)) {
    if (!row || typeof row !== 'object') continue;
    const record = row as Record<string, unknown>;
    const name = readString(record, NAME_KEYS);
    if (!name) continue;
    const role =
      readString(record, ROLE_KEYS) ||
      (record.isMainOwner === true ? 'PG Owner' : 'Staff');
    const key = `${name.toLowerCase()}|${role.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    people.push({ name, role });
  }

  return people;
}

export function handoverRecipientLabel(person: PgStaffOption): string {
  const name = person.name.trim();
  const role = person.role.trim();
  return role ? `${name} (${role})` : name;
}
