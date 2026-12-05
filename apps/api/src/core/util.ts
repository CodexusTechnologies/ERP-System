import { query, one, type Db, pool } from '../db/pool.js';

/** Round to 2 decimals (money) avoiding binary float artefacts. */
export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const round3 = (n: number) => Math.round((n + Number.EPSILON) * 1000) / 1000;

/** Atomically allocate the next human-readable document number, e.g. INV-00042. */
export async function nextNumber(key: string, db: Db = pool): Promise<string> {
  const row = await one<{ prefix: string; next_no: number; padding: number }>(
    `UPDATE sequences SET next_no = next_no + 1 WHERE key = $1
     RETURNING prefix, next_no - 1 AS next_no, padding`,
    [key],
    db,
  );
  if (!row) throw new Error(`Unknown sequence ${key}`);
  return `${row.prefix}${String(row.next_no).padStart(row.padding, '0')}`;
}

export async function audit(
  db: Db,
  userId: number | undefined,
  action: string,
  entity: string,
  entityId: string | number | null,
  details?: unknown,
) {
  await query(
    'INSERT INTO audit_log (user_id, action, entity, entity_id, details) VALUES ($1,$2,$3,$4,$5)',
    [userId ?? null, action, entity, entityId === null ? null : String(entityId), details ? JSON.stringify(details) : null],
    db,
  );
}

export const addDays = (isoDate: string, days: number) => {
  const d = new Date(isoDate + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

let clockOverride: string | null = null;

/**
 * Override "today" (YYYY-MM-DD). Used by the demo-data seeder to replay a year of history
 * through the real business logic, and by tests. Pass null to restore the system clock.
 */
export const setClock = (isoDate: string | null) => {
  clockOverride = isoDate;
};

export const today = () => clockOverride ?? new Date().toISOString().slice(0, 10);

/** Timestamp for "now" that respects the clock override. */
export const nowTs = () => (clockOverride ? `${clockOverride}T12:00:00Z` : new Date().toISOString());
