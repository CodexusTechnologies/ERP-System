import { Router } from 'express';
import { z } from 'zod';
import { guardModule } from '../../core/auth.js';
import { crudRouter, getById, listEntity, parseListParams } from '../../core/crud.js';
import { ah, badRequest, notFound } from '../../core/errors.js';
import { audit, nextNumber, round2, round3 } from '../../core/util.js';
import { one, pool, query, tx, type Db } from '../../db/pool.js';
import { moveStock, onHand } from '../inventory/stock.js';
import { boms, workOrders } from './entities.js';

export const manufacturingRouter = Router();

const bomSchema = z.object({
  name: z.string().trim().min(1).max(200),
  product_id: z.coerce.number().int(),
  output_qty: z.coerce.number().positive().default(1),
  active: z.boolean().default(true),
  notes: z.string().max(5000).nullable().optional(),
  components: z
    .array(z.object({ component_id: z.coerce.number().int(), quantity: z.coerce.number().positive() }))
    .min(1, 'Add at least one component'),
});

async function bomWithComponents(id: number, db?: Db) {
  const bom = await getById(boms, id, db);
  const components = await query(
    `SELECT bl.*, p.sku, p.name, p.uom, p.cost_price FROM bom_lines bl JOIN products p ON p.id = bl.component_id
     WHERE bl.bom_id = $1 ORDER BY bl.id`,
    [id],
    db,
  );
  return { ...bom, components };
}

async function writeComponents(db: Db, bomId: number, productId: number, comps: { component_id: number; quantity: number }[]) {
  if (comps.some((c) => c.component_id === productId)) throw badRequest('A product cannot be a component of itself');
  await query('DELETE FROM bom_lines WHERE bom_id = $1', [bomId], db);
  for (const c of comps) {
    await query('INSERT INTO bom_lines (bom_id, component_id, quantity) VALUES ($1,$2,$3)', [bomId, c.component_id, c.quantity], db);
  }
}

manufacturingRouter.get('/boms', guardModule('manufacturing'), ah(async (req, res) => res.json(await listEntity(boms, parseListParams(req)))));
manufacturingRouter.get('/boms/:id(\\d+)', guardModule('manufacturing'), ah(async (req, res) => res.json(await bomWithComponents(Number(req.params.id)))));

manufacturingRouter.post(
  '/boms',
  guardModule('manufacturing'),
  ah(async (req, res) => {
    const input = bomSchema.parse(req.body);
    const id = await tx(async (c) => {
      const code = await nextNumber('bom', c);
      const row = await one<{ id: number }>(
        'INSERT INTO boms (code, name, product_id, output_qty, active, notes) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
        [code, input.name, input.product_id, input.output_qty, input.active, input.notes ?? null],
        c,
      );
      await writeComponents(c, row!.id, input.product_id, input.components);
      await audit(c, req.user?.id, 'create', 'boms', row!.id, { code });
      return row!.id;
    });
    res.status(201).json(await bomWithComponents(id));
  }),
);

manufacturingRouter.put(
  '/boms/:id(\\d+)',
  guardModule('manufacturing'),
  ah(async (req, res) => {
    const id = Number(req.params.id);
    const input = bomSchema.parse(req.body);
    await tx(async (c) => {
      const row = await one(
        'UPDATE boms SET name=$1, product_id=$2, output_qty=$3, active=$4, notes=$5, updated_at=now() WHERE id=$6 RETURNING id',
        [input.name, input.product_id, input.output_qty, input.active, input.notes ?? null, id],
        c,
      );
      if (!row) throw notFound('Bill of materials not found');
      await writeComponents(c, id, input.product_id, input.components);
      await audit(c, req.user?.id, 'update', 'boms', id);
    });
    res.json(await bomWithComponents(id));
  }),
);

/** Material requirements for a work order, with current availability. */
async function requirements(db: Db, workOrderId: number) {
  const wo = await one<any>(
    'SELECT wo.*, b.product_id, b.output_qty, b.code AS bom_code FROM work_orders wo JOIN boms b ON b.id = wo.bom_id WHERE wo.id = $1',
    [workOrderId],
    db,
  );
  if (!wo) throw notFound('Work order not found');
  const comps = await query<{ component_id: number; quantity: number; sku: string; name: string; cost_price: number }>(
    'SELECT bl.component_id, bl.quantity, p.sku, p.name, p.cost_price FROM bom_lines bl JOIN products p ON p.id = bl.component_id WHERE bl.bom_id = $1',
    [wo.bom_id],
    db,
  );
  const factor = wo.quantity / wo.output_qty;
  const lines = [];
  for (const c of comps) {
    const required = round3(c.quantity * factor);
    const available = await onHand(db, c.component_id, wo.warehouse_id);
    lines.push({ ...c, required, available, shortage: round3(Math.max(0, required - available)), cost: round2(required * c.cost_price) });
  }
  return { wo, lines };
}

manufacturingRouter.get(
  '/work-orders/:id(\\d+)/requirements',
  guardModule('manufacturing'),
  ah(async (req, res) => {
    const { wo, lines } = await requirements(pool, Number(req.params.id));
    res.json({ work_order: wo, components: lines, can_produce: lines.every((l) => l.shortage === 0) });
  }),
);

const transition = (from: string[], to: string, action: string, effect?: (db: Db, id: number, userId?: number) => Promise<void>) =>
  ah(async (req, res) => {
    const id = Number(req.params.id);
    await tx(async (c) => {
      const wo = await one<{ status: string; number: string }>('SELECT status, number FROM work_orders WHERE id = $1 FOR UPDATE', [id], c);
      if (!wo) throw notFound('Work order not found');
      if (!from.includes(wo.status)) throw badRequest(`Cannot ${action} ${wo.number}: status is "${wo.status}"`);
      if (effect) await effect(c, id, req.user?.id);
      await query(
        `UPDATE work_orders SET status = $1, updated_at = now() ${to === 'completed' ? ', completed_at = now()' : ''} WHERE id = $2`,
        [to, id],
        c,
      );
      await audit(c, req.user?.id, action, 'work-orders', id);
    });
    res.json(await getById(workOrders, id));
  });

manufacturingRouter.post('/work-orders/:id(\\d+)/start', guardModule('manufacturing'), transition(['planned'], 'in_progress', 'start'));
manufacturingRouter.post('/work-orders/:id(\\d+)/cancel', guardModule('manufacturing'), transition(['planned', 'in_progress'], 'cancelled', 'cancel'));

/** Complete: consume components and receive the finished goods at material cost. */
manufacturingRouter.post(
  '/work-orders/:id(\\d+)/complete',
  guardModule('manufacturing'),
  transition(['in_progress'], 'completed', 'complete', async (db, id, userId) => {
    const { wo, lines } = await requirements(db, id);
    const short = lines.filter((l) => l.shortage > 0);
    if (short.length) throw badRequest(`Insufficient components: ${short.map((s) => `${s.sku} (short ${s.shortage})`).join(', ')}`);
    let cost = 0;
    for (const l of lines) {
      await moveStock(db, { productId: l.component_id, warehouseId: wo.warehouse_id, quantity: -l.required, type: 'production_out', reference: wo.number, userId });
      cost += l.cost;
    }
    const unitCost = round2(cost / wo.quantity);
    await moveStock(db, { productId: wo.product_id, warehouseId: wo.warehouse_id, quantity: wo.quantity, unitCost, type: 'production_in', reference: wo.number, userId });
    await query('UPDATE products SET cost_price = $1, updated_at = now() WHERE id = $2', [unitCost, wo.product_id], db);
  }),
);

crudRouter(workOrders, manufacturingRouter);
