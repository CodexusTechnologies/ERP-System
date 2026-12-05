import { Router } from 'express';
import { z } from 'zod';
import { guardModule } from './auth.js';
import { getById, listEntity, parseListParams } from './crud.js';
import type { EntityDef } from './entity.js';
import { ah, badRequest, notFound } from './errors.js';
import { audit, nextNumber, round2 } from './util.js';
import { one, query, tx, type Db, pool } from '../db/pool.js';

/**
 * Commercial documents (sales orders, purchase orders, invoices, bills) share one shape:
 * a header + priced lines. This module implements their common behaviour once.
 */
export interface DocConfig {
  entity: EntityDef;
  linesTable: string;
  sequence: string;
  /** Header columns a user may set, with their validators. */
  header: z.ZodRawShape;
  /** Statuses in which the document can still be edited or deleted. */
  editable: string[];
}

export const lineSchema = z.object({
  product_id: z.coerce.number().int().nullable().optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  quantity: z.coerce.number().positive(),
  unit_price: z.coerce.number().min(0),
  discount_pct: z.coerce.number().min(0).max(100).default(0),
  tax_rate: z.coerce.number().min(0).max(100).default(0),
});
export type LineInput = z.infer<typeof lineSchema>;

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');
export const optDate = z.preprocess((v) => (v === '' ? null : v), isoDate.nullable().optional());

/** Compute line totals and document totals. Line totals are net of discount, excluding tax. */
export function computeTotals(lines: LineInput[]) {
  let subtotal = 0;
  let discount = 0;
  let tax = 0;
  const computed = lines.map((l) => {
    const gross = round2(l.quantity * l.unit_price);
    const disc = round2((gross * (l.discount_pct ?? 0)) / 100);
    const net = round2(gross - disc);
    const lineTax = round2((net * (l.tax_rate ?? 0)) / 100);
    subtotal += gross;
    discount += disc;
    tax += lineTax;
    return { ...l, line_total: net };
  });
  subtotal = round2(subtotal);
  discount = round2(discount);
  tax = round2(tax);
  return { lines: computed, subtotal, discount_total: discount, tax_total: tax, total: round2(subtotal - discount + tax) };
}

export async function getDocument(cfg: DocConfig, id: number, db: Db = pool) {
  const header = await getById(cfg.entity, id, db);
  const lines = await query(
    `SELECT l.*, p.sku AS product_sku, p.name AS product_name, p.uom AS product_uom
     FROM ${cfg.linesTable} l LEFT JOIN products p ON p.id = l.product_id
     WHERE l.document_id = $1 ORDER BY l.id`,
    [id],
    db,
  );
  return { ...header, lines };
}

async function fillLineDefaults(db: Db, lines: LineInput[]) {
  for (const l of lines) {
    if (!l.product_id) {
      if (!l.description) throw badRequest('Lines without a product need a description');
      continue;
    }
    const p = await one<{ name: string }>('SELECT name FROM products WHERE id = $1', [l.product_id], db);
    if (!p) throw badRequest(`Product ${l.product_id} does not exist`);
    if (!l.description) l.description = p.name;
  }
}

async function writeLines(db: Db, cfg: DocConfig, docId: number, lines: ReturnType<typeof computeTotals>['lines']) {
  await query(`DELETE FROM ${cfg.linesTable} WHERE document_id = $1`, [docId], db);
  for (const l of lines) {
    await query(
      `INSERT INTO ${cfg.linesTable} (document_id, product_id, description, quantity, unit_price, discount_pct, tax_rate, line_total)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [docId, l.product_id ?? null, l.description ?? null, l.quantity, l.unit_price, l.discount_pct, l.tax_rate, l.line_total],
      db,
    );
  }
}

/** Create a document with lines inside an existing transaction. */
export async function createDocument(
  cfg: DocConfig,
  input: unknown,
  userId: number | undefined,
  db: Db,
  extra: Record<string, unknown> = {},
) {
  const schema = z.object({ ...cfg.header, lines: z.array(lineSchema).min(1, 'Add at least one line') });
  const { lines, ...header } = schema.parse(input) as Record<string, any> & { lines: LineInput[] };
  await fillLineDefaults(db, lines);
  const totals = computeTotals(lines);
  const number = await nextNumber(cfg.sequence, db);
  const data: Record<string, unknown> = {
    ...Object.fromEntries(Object.entries(header).filter(([, v]) => v !== undefined)),
    ...extra,
    number,
    subtotal: totals.subtotal,
    discount_total: totals.discount_total,
    tax_total: totals.tax_total,
    total: totals.total,
    created_by: userId ?? null,
  };
  const cols = Object.keys(data);
  const row = await one<{ id: number }>(
    `INSERT INTO ${cfg.entity.table} (${cols.join(', ')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`,
    cols.map((c) => data[c]),
    db,
  );
  await writeLines(db, cfg, row!.id, totals.lines);
  await audit(db, userId, 'create', cfg.entity.key, row!.id, { number, total: totals.total });
  return getDocument(cfg, row!.id, db);
}

export async function updateDocument(cfg: DocConfig, id: number, input: unknown, userId: number | undefined, db: Db) {
  const current = await one<{ status: string }>(`SELECT status FROM ${cfg.entity.table} WHERE id = $1 FOR UPDATE`, [id], db);
  if (!current) throw notFound(`${cfg.entity.singular} not found`);
  if (!cfg.editable.includes(current.status)) throw badRequest(`A ${current.status} ${cfg.entity.singular.toLowerCase()} can no longer be edited`);
  const schema = z.object({ ...cfg.header, lines: z.array(lineSchema).min(1).optional() }).partial();
  const { lines, ...header } = schema.parse(input) as Record<string, any> & { lines?: LineInput[] };
  const data: Record<string, unknown> = Object.fromEntries(Object.entries(header).filter(([, v]) => v !== undefined));
  if (lines) {
    await fillLineDefaults(db, lines);
    const totals = computeTotals(lines);
    Object.assign(data, {
      subtotal: totals.subtotal,
      discount_total: totals.discount_total,
      tax_total: totals.tax_total,
      total: totals.total,
    });
    await writeLines(db, cfg, id, totals.lines);
  }
  const cols = Object.keys(data);
  if (cols.length) {
    await query(
      `UPDATE ${cfg.entity.table} SET ${cols.map((c, i) => `${c} = $${i + 1}`).join(', ')}, updated_at = now() WHERE id = $${cols.length + 1}`,
      [...cols.map((c) => data[c]), id],
      db,
    );
  }
  await audit(db, userId, 'update', cfg.entity.key, id, { fields: cols });
  return getDocument(cfg, id, db);
}

/** Lock a document row and assert its current status. */
export async function lockDoc<T = Record<string, any>>(cfg: DocConfig, id: number, db: Db, allowed: string[], action: string) {
  const doc = await one<T & { status: string; number: string }>(`SELECT * FROM ${cfg.entity.table} WHERE id = $1 FOR UPDATE`, [id], db);
  if (!doc) throw notFound(`${cfg.entity.singular} not found`);
  if (!allowed.includes(doc.status)) {
    throw badRequest(`Cannot ${action} ${doc.number}: status is "${doc.status}" (expected ${allowed.join(' or ')})`);
  }
  return doc;
}

export async function setStatus(cfg: DocConfig, id: number, status: string, db: Db, userId?: number) {
  await query(`UPDATE ${cfg.entity.table} SET status = $1, updated_at = now() WHERE id = $2`, [status, id], db);
  await audit(db, userId, `status:${status}`, cfg.entity.key, id);
}

export type DocAction = (id: number, body: any, userId: number | undefined, db: Db) => Promise<unknown>;

/** Router with list / get / create / update / delete + named actions (POST /:id/<action>). */
export function documentRouter(cfg: DocConfig, actions: Record<string, DocAction> = {}, router = Router()) {
  const base = `/${cfg.entity.key}`;
  const guard = guardModule(cfg.entity.module);
  router.get(base, guard, ah(async (req, res) => res.json(await listEntity(cfg.entity, parseListParams(req)))));
  router.get(`${base}/:id(\\d+)`, guard, ah(async (req, res) => res.json(await getDocument(cfg, Number(req.params.id)))));
  router.post(base, guard, ah(async (req, res) => res.status(201).json(await tx((c) => createDocument(cfg, req.body, req.user?.id, c)))));
  router.put(
    `${base}/:id(\\d+)`,
    guard,
    ah(async (req, res) => res.json(await tx((c) => updateDocument(cfg, Number(req.params.id), req.body, req.user?.id, c)))),
  );
  router.delete(
    `${base}/:id(\\d+)`,
    guard,
    ah(async (req, res) => {
      await tx(async (c) => {
        const id = Number(req.params.id);
        await lockDoc(cfg, id, c, cfg.editable, 'delete');
        await query(`DELETE FROM ${cfg.entity.table} WHERE id = $1`, [id], c);
        await audit(c, req.user?.id, 'delete', cfg.entity.key, id);
      });
      res.status(204).end();
    }),
  );
  for (const [name, fn] of Object.entries(actions)) {
    router.post(
      `${base}/:id(\\d+)/${name}`,
      guard,
      ah(async (req, res) => {
        const id = Number(req.params.id);
        const result = await tx((c) => fn(id, req.body ?? {}, req.user?.id, c));
        res.json(result ?? (await getDocument(cfg, id)));
      }),
    );
  }
  return router;
}
