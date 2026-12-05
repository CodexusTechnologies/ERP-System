import { Router } from 'express';
import { z } from 'zod';
import { guardModule } from '../../core/auth.js';
import { crudRouter, getById, listEntity, parseListParams } from '../../core/crud.js';
import { documentRouter, isoDate, lockDoc, setStatus, type DocConfig } from '../../core/documents.js';
import { ah, badRequest, notFound } from '../../core/errors.js';
import { addDays, audit, nextNumber, round2, today } from '../../core/util.js';
import { one, query, tx, type Db } from '../../db/pool.js';
import { billDoc, invoiceDoc } from './docs.js';
import { accounts, journalEntries, payments } from './entities.js';
import { postJournal, reverseJournals } from './posting.js';

export const financeRouter = Router();
crudRouter(accounts, financeRouter);
crudRouter(payments, financeRouter);

const paymentSchema = z.object({
  amount: z.coerce.number().positive(),
  payment_date: isoDate.optional(),
  method: z.enum(['cash', 'bank_transfer', 'card', 'cheque', 'online']).default('bank_transfer'),
  reference: z.string().max(200).nullable().optional(),
});

/** Shared issue / pay / void behaviour for receivables (invoices) and payables (bills). */
function arapActions(cfg: DocConfig, kind: 'invoice' | 'bill') {
  const partyCol = kind === 'invoice' ? 'customer_id' : 'supplier_id';
  const partyTable = kind === 'invoice' ? 'customers' : 'suppliers';

  return {
    /** Issue: finalise the document and post it to the general ledger. */
    async issue(id: number, _body: unknown, userId: number | undefined, db: Db) {
      const doc = await lockDoc<any>(cfg, id, db, ['draft'], 'issue');
      const due = doc.due_date ?? addDays(doc.issue_date, (await one<any>(`SELECT payment_terms FROM ${partyTable} WHERE id = $1`, [doc[partyCol]], db))?.payment_terms ?? 30);
      const net = round2(doc.subtotal - doc.discount_total);
      if (kind === 'invoice') {
        await postJournal(db, {
          date: doc.issue_date,
          memo: `Customer invoice ${doc.number}`,
          source: 'invoice',
          sourceRef: doc.number,
          userId,
          lines: [
            { account: 'accounts_receivable', debit: doc.total },
            { account: 'sales_revenue', credit: net },
            { account: 'tax_payable', credit: doc.tax_total },
          ],
        });
      } else {
        // Split stocked goods (inventory) from services / non-stock lines (expense)
        const split = await one<{ stock: number; other: number }>(
          `SELECT COALESCE(SUM(l.line_total) FILTER (WHERE p.type IN ('goods','raw_material')),0) AS stock,
                  COALESCE(SUM(l.line_total) FILTER (WHERE p.type IS NULL OR p.type = 'service'),0) AS other
           FROM bill_lines l LEFT JOIN products p ON p.id = l.product_id WHERE l.document_id = $1`,
          [id],
          db,
        );
        await postJournal(db, {
          date: doc.issue_date,
          memo: `Supplier bill ${doc.number}${doc.supplier_ref ? ' / ' + doc.supplier_ref : ''}`,
          source: 'bill',
          sourceRef: doc.number,
          userId,
          lines: [
            { account: 'inventory', debit: split?.stock ?? 0 },
            { account: 'operating_expenses', debit: split?.other ?? 0 },
            { account: 'input_tax', debit: doc.tax_total },
            { account: 'accounts_payable', credit: doc.total },
          ],
        });
      }
      await query(`UPDATE ${cfg.entity.table} SET due_date = $1 WHERE id = $2`, [due, id], db);
      await setStatus(cfg, id, 'issued', db, userId);
    },

    /** Register a (partial) payment against the document. */
    async pay(id: number, body: unknown, userId: number | undefined, db: Db) {
      const p = paymentSchema.parse(body);
      const doc = await lockDoc<any>(cfg, id, db, ['issued', 'partial'], 'register a payment for');
      const outstanding = round2(doc.total - doc.amount_paid);
      if (round2(p.amount) > outstanding) throw badRequest(`Payment exceeds the outstanding balance of ${outstanding.toFixed(2)}`);
      const number = await nextNumber(kind === 'invoice' ? 'payment_in' : 'payment_out', db);
      const date = p.payment_date ?? today();
      await query(
        `INSERT INTO payments (number, direction, ${kind}_id, ${partyCol}, amount, payment_date, method, reference, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [number, kind === 'invoice' ? 'in' : 'out', id, doc[partyCol], p.amount, date, p.method, p.reference ?? null, userId ?? null],
        db,
      );
      await postJournal(db, {
        date,
        memo: `${kind === 'invoice' ? 'Receipt' : 'Payment'} ${number} for ${doc.number}`,
        source: 'payment',
        sourceRef: number,
        userId,
        lines:
          kind === 'invoice'
            ? [
                { account: 'bank', debit: p.amount },
                { account: 'accounts_receivable', credit: p.amount },
              ]
            : [
                { account: 'accounts_payable', debit: p.amount },
                { account: 'bank', credit: p.amount },
              ],
      });
      const paid = round2(doc.amount_paid + p.amount);
      await query(`UPDATE ${cfg.entity.table} SET amount_paid = $1 WHERE id = $2`, [paid, id], db);
      await setStatus(cfg, id, paid >= doc.total ? 'paid' : 'partial', db, userId);
    },

    /** Void an issued document without payments; reverses its ledger postings. */
    async void(id: number, _body: unknown, userId: number | undefined, db: Db) {
      const doc = await lockDoc<any>(cfg, id, db, ['draft', 'issued'], 'void');
      if (doc.amount_paid > 0) throw badRequest('Documents with payments cannot be voided');
      if (doc.status === 'issued') await reverseJournals(db, kind, doc.number, today(), userId);
      await setStatus(cfg, id, 'void', db, userId);
    },
  };
}

documentRouter(invoiceDoc, arapActions(invoiceDoc, 'invoice'), financeRouter);
documentRouter(billDoc, arapActions(billDoc, 'bill'), financeRouter);

// ----- Journal entries ---------------------------------------------------
const manualJournalSchema = z.object({
  entry_date: isoDate.optional(),
  memo: z.string().trim().min(1).max(500),
  lines: z
    .array(
      z.object({
        account_id: z.coerce.number().int(),
        description: z.string().max(500).nullable().optional(),
        debit: z.coerce.number().min(0).default(0),
        credit: z.coerce.number().min(0).default(0),
      }),
    )
    .min(2),
});

financeRouter.get('/journal-entries', guardModule('finance'), ah(async (req, res) => res.json(await listEntity(journalEntries, parseListParams(req)))));

financeRouter.get(
  '/journal-entries/:id(\\d+)',
  guardModule('finance'),
  ah(async (req, res) => {
    const entry = await getById(journalEntries, Number(req.params.id));
    const lines = await query(
      `SELECT l.*, a.code AS account_code, a.name AS account_name FROM journal_lines l
       JOIN accounts a ON a.id = l.account_id WHERE l.entry_id = $1 ORDER BY l.id`,
      [req.params.id],
    );
    res.json({ ...entry, lines });
  }),
);

financeRouter.post(
  '/journal-entries',
  guardModule('finance'),
  ah(async (req, res) => {
    const input = manualJournalSchema.parse(req.body);
    const result = await tx(async (c) => {
      const r = await postJournal(c, {
        date: input.entry_date ?? today(),
        memo: input.memo,
        source: 'manual',
        userId: req.user?.id,
        lines: input.lines.map((l) => ({ account: l.account_id, debit: l.debit, credit: l.credit, description: l.description ?? undefined })),
      });
      await audit(c, req.user?.id, 'create', 'journal-entries', r.id, { memo: input.memo });
      return r;
    });
    res.status(201).json(await getById(journalEntries, result.id));
  }),
);

/** General ledger for one account with running balance. */
financeRouter.get(
  '/accounts/:id(\\d+)/ledger',
  guardModule('finance'),
  ah(async (req, res) => {
    const account = await one<{ type: string }>('SELECT * FROM accounts WHERE id = $1', [req.params.id]);
    if (!account) throw notFound('Account not found');
    const rows = await query<{ debit: number; credit: number }>(
      `SELECT e.entry_date, e.number, e.memo, l.debit, l.credit FROM journal_lines l
       JOIN journal_entries e ON e.id = l.entry_id WHERE l.account_id = $1 ORDER BY e.entry_date, e.id`,
      [req.params.id],
    );
    const debitNormal = ['asset', 'expense'].includes(account.type);
    let bal = 0;
    const lines = rows.map((r) => {
      bal = round2(bal + (debitNormal ? r.debit - r.credit : r.credit - r.debit));
      return { ...r, balance: bal };
    });
    res.json({ account, lines, balance: bal });
  }),
);
