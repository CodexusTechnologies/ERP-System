import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { guardModule, requirePerm } from '../../core/auth.js';
import { crudRouter, getById } from '../../core/crud.js';
import { ah, badRequest } from '../../core/errors.js';
import { ROLES } from '../../core/rbac.js';
import { audit } from '../../core/util.js';
import { one, pool, query, tx } from '../../db/pool.js';
import { users } from './entities.js';

export const adminRouter = Router();

const userSchema = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email(),
  role: z.enum(ROLES),
  active: z.boolean().default(true),
  password: z.string().min(8, 'Use at least 8 characters').optional(),
});

function strip(u: any) {
  if (!u || typeof u !== 'object') return u;
  const { password_hash: _ph, ...rest } = u;
  return rest;
}

// Registered before the generic routes: never send password hashes to clients.
adminRouter.use('/users', (_req, res, next) => {
  const json = res.json.bind(res);
  res.json = (body: any) => json(Array.isArray(body?.data) ? { ...body, data: body.data.map(strip) } : strip(body));
  next();
});

crudRouter(users, adminRouter); // list + get

adminRouter.post(
  '/users',
  guardModule('admin'),
  ah(async (req, res) => {
    const input = userSchema.parse(req.body);
    if (!input.password) throw badRequest('A password is required for new users');
    const id = await tx(async (c) => {
      const row = await one<{ id: number }>(
        'INSERT INTO users (name, email, role, active, password_hash) VALUES ($1,lower($2),$3,$4,$5) RETURNING id',
        [input.name, input.email, input.role, input.active, await bcrypt.hash(input.password!, 10)],
        c,
      );
      await audit(c, req.user?.id, 'create', 'users', row!.id, { email: input.email, role: input.role });
      return row!.id;
    });
    res.status(201).json(strip(await getById(users, id)));
  }),
);

adminRouter.put(
  '/users/:id(\\d+)',
  guardModule('admin'),
  ah(async (req, res) => {
    const id = Number(req.params.id);
    const input = userSchema.partial().parse(req.body);
    if (id === req.user!.id && (input.active === false || (input.role && input.role !== 'admin'))) {
      throw badRequest('You cannot deactivate or demote your own account');
    }
    await tx(async (c) => {
      const sets: string[] = [];
      const vals: unknown[] = [];
      for (const k of ['name', 'role', 'active'] as const) {
        if (input[k] !== undefined) {
          vals.push(input[k]);
          sets.push(`${k} = $${vals.length}`);
        }
      }
      if (input.email) {
        vals.push(input.email);
        sets.push(`email = lower($${vals.length})`);
      }
      if (input.password) {
        vals.push(await bcrypt.hash(input.password, 10));
        sets.push(`password_hash = $${vals.length}`);
      }
      if (!sets.length) throw badRequest('Nothing to update');
      vals.push(id);
      await query(`UPDATE users SET ${sets.join(', ')}, updated_at = now() WHERE id = $${vals.length}`, vals, c);
      await audit(c, req.user?.id, 'update', 'users', id, { ...input, password: input.password ? '***' : undefined });
    });
    res.json(strip(await getById(users, id)));
  }),
);


// Lightweight user directory (id + name) so any signed-in user can pick owners/assignees.
adminRouter.get(
  '/directory/users',
  ah(async (_req, res) => res.json({ data: await query("SELECT id, name, role FROM users WHERE active ORDER BY name") })),
);

// ----- Company settings ----------------------------------------------------
const settingsSchema = z.object({
  name: z.string().trim().min(1).max(200),
  legal_name: z.string().max(200).nullable().optional(),
  tax_id: z.string().max(100).nullable().optional(),
  email: z.string().max(200).nullable().optional(),
  phone: z.string().max(100).nullable().optional(),
  address: z.string().max(1000).nullable().optional(),
  currency: z.string().trim().length(3).toUpperCase(),
  fiscal_year_start: z.coerce.number().int().min(1).max(12),
  default_tax_rate: z.coerce.number().min(0).max(100),
});

// Any signed-in user may read basic company info (name, currency) to render the UI.
adminRouter.get('/settings', ah(async (_req, res) => res.json(await one('SELECT * FROM company_settings WHERE id = 1'))));

adminRouter.put(
  '/settings',
  requirePerm('admin', 'write'),
  ah(async (req, res) => {
    const s = settingsSchema.parse(req.body);
    const cols = Object.keys(s) as (keyof typeof s)[];
    await query(
      `UPDATE company_settings SET ${cols.map((c, i) => `${c} = $${i + 1}`).join(', ')}, updated_at = now() WHERE id = 1`,
      cols.map((c) => s[c] ?? null),
    );
    await audit(pool, req.user?.id, 'update', 'settings', 1, s);
    res.json(await one('SELECT * FROM company_settings WHERE id = 1'));
  }),
);

// ----- Audit log -----------------------------------------------------------
adminRouter.get(
  '/audit-log',
  requirePerm('admin', 'read'),
  ah(async (req, res) => {
    const pageSize = Math.min(200, Number(req.query.pageSize ?? 50));
    const page = Math.max(1, Number(req.query.page ?? 1));
    const rows = await query(
      `SELECT a.*, u.name AS user_name FROM audit_log a LEFT JOIN users u ON u.id = a.user_id
       ORDER BY a.created_at DESC LIMIT $1 OFFSET $2`,
      [pageSize, (page - 1) * pageSize],
    );
    const total = await one<{ count: number }>('SELECT COUNT(*)::int AS count FROM audit_log');
    res.json({ data: rows, total: total?.count ?? 0, page, pageSize });
  }),
);
