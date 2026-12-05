import { badRequest } from '../../core/errors.js';
import { nextNumber, round2 } from '../../core/util.js';
import { one, query, type Db } from '../../db/pool.js';

/** Well-known accounts the system posts to automatically (seeded with these system keys). */
export type SystemAccount =
  | 'bank'
  | 'accounts_receivable'
  | 'inventory'
  | 'input_tax'
  | 'accounts_payable'
  | 'tax_payable'
  | 'payroll_liabilities'
  | 'owner_equity'
  | 'sales_revenue'
  | 'cost_of_goods_sold'
  | 'operating_expenses'
  | 'payroll_expense';

export interface PostingLine {
  account: SystemAccount | number;
  debit?: number;
  credit?: number;
  description?: string;
}

export interface PostingInput {
  date: string;
  memo: string;
  source: string;
  sourceRef?: string;
  lines: PostingLine[];
  userId?: number;
}

async function resolveAccount(db: Db, a: SystemAccount | number): Promise<number> {
  if (typeof a === 'number') return a;
  const row = await one<{ id: number }>('SELECT id FROM accounts WHERE system_key = $1', [a], db);
  if (!row) throw new Error(`System account "${a}" is missing — run the seed or create it in the chart of accounts`);
  return row.id;
}

/** Validate and post a balanced double-entry journal. Zero lines are dropped. */
export async function postJournal(db: Db, input: PostingInput) {
  const lines = input.lines
    .map((l) => ({ ...l, debit: round2(l.debit ?? 0), credit: round2(l.credit ?? 0) }))
    .filter((l) => l.debit !== 0 || l.credit !== 0);
  if (lines.length < 2) throw badRequest('A journal entry needs at least two non-zero lines');
  for (const l of lines) {
    if (l.debit < 0 || l.credit < 0) throw badRequest('Debit and credit amounts must be positive');
    if (l.debit > 0 && l.credit > 0) throw badRequest('A line cannot have both a debit and a credit');
  }
  const dr = round2(lines.reduce((s, l) => s + l.debit, 0));
  const cr = round2(lines.reduce((s, l) => s + l.credit, 0));
  if (dr !== cr) throw badRequest(`Journal is not balanced: debits ${dr.toFixed(2)} ≠ credits ${cr.toFixed(2)}`);

  const number = await nextNumber('journal', db);
  const entry = await one<{ id: number }>(
    `INSERT INTO journal_entries (number, entry_date, memo, source, source_ref, total, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [number, input.date, input.memo, input.source, input.sourceRef ?? null, dr, input.userId ?? null],
    db,
  );
  for (const l of lines) {
    await query(
      'INSERT INTO journal_lines (entry_id, account_id, description, debit, credit) VALUES ($1,$2,$3,$4,$5)',
      [entry!.id, await resolveAccount(db, l.account), l.description ?? null, l.debit, l.credit],
      db,
    );
  }
  return { id: entry!.id, number };
}

/** Post the mirror image of every journal created for a source document (used when voiding). */
export async function reverseJournals(db: Db, source: string, sourceRef: string, date: string, userId?: number) {
  const entries = await query<{ id: number; number: string }>(
    'SELECT id, number FROM journal_entries WHERE source = $1 AND source_ref = $2',
    [source, sourceRef],
    db,
  );
  for (const e of entries) {
    const lines = await query<{ account_id: number; debit: number; credit: number }>(
      'SELECT account_id, debit, credit FROM journal_lines WHERE entry_id = $1',
      [e.id],
      db,
    );
    await postJournal(db, {
      date,
      memo: `Reversal of ${e.number}`,
      source: `${source}_void`,
      sourceRef,
      userId,
      lines: lines.map((l) => ({ account: l.account_id, debit: l.credit, credit: l.debit })),
    });
  }
}
