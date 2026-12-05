import { Router, type Request } from 'express';
import { guardModule } from './auth.js';
import { ah, badRequest, notFound } from './errors.js';
import { schemasFor, type EntityDef } from './entity.js';
import { one, query, tx, type Db, pool } from '../db/pool.js';
import { audit, nextNumber } from './util.js';
import { getEntity } from '../modules/registry.js';

const ident = (s: string) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw new Error(`Unsafe identifier ${s}`);
  return `"${s}"`;
};

/** SELECT list for an entity: all columns + reference labels + virtual fields. */
export function selectList(def: EntityDef, alias = 't') {
  const parts = [`${alias}.*`];
  for (const f of def.fields) {
    if (f.type === 'ref' && f.ref) {
      const ref = getEntity(f.ref);
      parts.push(
        `(SELECT ${ref.labelSql} FROM ${ident(ref.table)} WHERE id = ${alias}.${ident(f.name)}) AS ${ident(f.name + '_label')}`,
      );
    }
    if (f.virtual) parts.push(`(${f.virtual}) AS ${ident(f.name)}`);
  }
  return parts.join(', ');
}

export interface ListParams {
  page: number;
  pageSize: number;
  search?: string;
  sort?: string;
  order: 'asc' | 'desc';
  filters: Record<string, string>;
  from?: string;
  to?: string;
}

export function parseListParams(req: Request): ListParams {
  const q = req.query as Record<string, string>;
  const page = Math.max(1, parseInt(q.page ?? '1', 10) || 1);
  const pageSize = Math.min(500, Math.max(1, parseInt(q.pageSize ?? '25', 10) || 25));
  const { page: _p, pageSize: _ps, search, sort, order, from, to, ...filters } = q;
  return { page, pageSize, search, sort, order: order === 'asc' ? 'asc' : 'desc', filters, from, to };
}

export async function listEntity(def: EntityDef, p: ListParams, db: Db = pool) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (p.search && def.searchable.length) {
    params.push(`%${p.search}%`);
    where.push(`(${def.searchable.map((c) => `CAST(t.${ident(c)} AS TEXT) ILIKE $${params.length}`).join(' OR ')})`);
  }
  for (const [k, v] of Object.entries(p.filters)) {
    const f = def.fields.find((x) => x.name === k && !x.virtual);
    if (!f || v === '' || v === undefined) continue;
    if (v === 'null') {
      where.push(`t.${ident(k)} IS NULL`);
      continue;
    }
    params.push(f.type === 'boolean' ? v === 'true' : v);
    where.push(`t.${ident(k)} = $${params.length}`);
  }
  if (def.dateField && p.from) {
    params.push(p.from);
    where.push(`t.${ident(def.dateField)} >= $${params.length}`);
  }
  if (def.dateField && p.to) {
    params.push(p.to);
    where.push(`t.${ident(def.dateField)} <= $${params.length}`);
  }
  const sortable = new Set(['id', 'created_at', ...def.fields.map((f) => f.name)]);
  const [defaultSortCol, defaultSortDir] = (def.defaultSort ?? 'id desc').split(' ');
  const sortCol = p.sort && sortable.has(p.sort) ? p.sort : defaultSortCol;
  const dir = p.sort ? p.order : (defaultSortDir ?? 'desc');
  const isVirtual = def.fields.find((f) => f.name === sortCol)?.virtual;
  const orderBy = `${isVirtual ? ident(sortCol) : `t.${ident(sortCol)}`} ${dir === 'asc' ? 'ASC' : 'DESC'} NULLS LAST, t.id DESC`;
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const countRow = await one<{ count: number }>(
    `SELECT COUNT(*)::int AS count FROM ${ident(def.table)} t ${whereSql}`,
    params,
    db,
  );
  params.push(p.pageSize, (p.page - 1) * p.pageSize);
  const data = await query(
    `SELECT ${selectList(def)} FROM ${ident(def.table)} t ${whereSql}
     ORDER BY ${orderBy} LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
    db,
  );
  return { data, total: countRow?.count ?? 0, page: p.page, pageSize: p.pageSize };
}

export async function getById(def: EntityDef, id: number, db: Db = pool) {
  const row = await one(`SELECT ${selectList(def)} FROM ${ident(def.table)} t WHERE t.id = $1`, [id], db);
  if (!row) throw notFound(`${def.singular} not found`);
  return row;
}

export async function createEntity(def: EntityDef, input: unknown, userId: number | undefined, db: Db) {
  let data = schemasFor(def).create.parse(input) as Record<string, any>;
  if (def.beforeSave) data = def.beforeSave(data, 'create');
  for (const f of def.fields) {
    if (f.sequence && !data[f.name]) data[f.name] = await nextNumber(f.sequence, db);
    if (data[f.name] === undefined && f.default !== undefined) data[f.name] = f.default;
  }
  // Writable fields plus system fields filled by beforeSave/sequence (zod already stripped user input for those)
  const cols = def.fields
    .filter((f) => !f.virtual)
    .map((f) => f.name)
    .filter((c) => data[c] !== undefined);
  const row = await one<{ id: number }>(
    `INSERT INTO ${ident(def.table)} (${cols.map(ident).join(', ')})
     VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`,
    cols.map((c) => data[c]),
    db,
  );
  await audit(db, userId, 'create', def.key, row!.id, data);
  return getById(def, row!.id, db);
}

export async function updateEntity(def: EntityDef, id: number, input: unknown, userId: number | undefined, db: Db) {
  let data = schemasFor(def).update.parse(input) as Record<string, any>;
  if (def.beforeSave) data = def.beforeSave(data, 'update');
  const cols = Object.keys(data).filter((c) => data[c] !== undefined);
  if (!cols.length) throw badRequest('No fields to update');
  const sets = cols.map((c, i) => `${ident(c)} = $${i + 1}`);
  sets.push('updated_at = now()');
  const row = await one(
    `UPDATE ${ident(def.table)} SET ${sets.join(', ')} WHERE id = $${cols.length + 1} RETURNING id`,
    [...cols.map((c) => data[c]), id],
    db,
  );
  if (!row) throw notFound(`${def.singular} not found`);
  await audit(db, userId, 'update', def.key, id, data);
  return getById(def, id, db);
}

/** Mount generic list/get/create/update/delete routes for an entity. */
export function crudRouter(def: EntityDef, router = Router()) {
  const base = `/${def.key}`;
  router.get(base, guardModule(def.module), ah(async (req, res) => res.json(await listEntity(def, parseListParams(req)))));
  router.get(`${base}/:id(\\d+)`, guardModule(def.module), ah(async (req, res) => res.json(await getById(def, Number(req.params.id)))));
  if (def.readonlyEntity) return router;
  router.post(
    base,
    guardModule(def.module),
    ah(async (req, res) => res.status(201).json(await tx((c) => createEntity(def, req.body, req.user?.id, c)))),
  );
  if (def.immutable) return router;
  router.put(
    `${base}/:id(\\d+)`,
    guardModule(def.module),
    ah(async (req, res) => res.json(await tx((c) => updateEntity(def, Number(req.params.id), req.body, req.user?.id, c)))),
  );
  router.delete(
    `${base}/:id(\\d+)`,
    guardModule(def.module),
    ah(async (req, res) => {
      const id = Number(req.params.id);
      await tx(async (c) => {
        const row = await one(`DELETE FROM ${ident(def.table)} WHERE id = $1 RETURNING id`, [id], c);
        if (!row) throw notFound(`${def.singular} not found`);
        await audit(c, req.user?.id, 'delete', def.key, id);
      });
      res.status(204).end();
    }),
  );
  return router;
}
