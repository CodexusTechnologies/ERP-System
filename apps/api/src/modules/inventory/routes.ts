import { Router } from 'express';
import { z } from 'zod';
import { guardModule } from '../../core/auth.js';
import { crudRouter } from '../../core/crud.js';
import { ah, badRequest } from '../../core/errors.js';
import { audit, nextNumber } from '../../core/util.js';
import { query, tx } from '../../db/pool.js';
import { productCategories, products, stockMovements, warehouses } from './entities.js';
import { moveStock } from './stock.js';

export const inventoryRouter = Router();

crudRouter(productCategories, inventoryRouter);
crudRouter(products, inventoryRouter);
crudRouter(warehouses, inventoryRouter);

/** Stock on hand per product and warehouse, with value and low-stock flag. */
inventoryRouter.get(
  '/stock-levels',
  guardModule('inventory'),
  ah(async (req, res) => {
    const params: unknown[] = [];
    let where = "WHERE p.type <> 'service' AND p.active";
    if (req.query.warehouse_id) {
      params.push(Number(req.query.warehouse_id));
      where += ` AND m.warehouse_id = $${params.length}`;
    }
    if (req.query.search) {
      params.push(`%${req.query.search}%`);
      where += ` AND (p.sku ILIKE $${params.length} OR p.name ILIKE $${params.length})`;
    }
    const rows = await query(
      `SELECT p.id AS product_id, p.sku, p.name, p.uom, p.cost_price, p.reorder_level,
              c.name AS category,
              COALESCE(SUM(m.quantity),0) AS on_hand,
              ROUND(COALESCE(SUM(m.quantity),0) * p.cost_price, 2) AS stock_value,
              COALESCE(SUM(m.quantity),0) <= p.reorder_level AS low_stock
       FROM products p
       LEFT JOIN product_categories c ON c.id = p.category_id
       LEFT JOIN stock_movements m ON m.product_id = p.id
       ${where}
       GROUP BY p.id, c.name
       ORDER BY low_stock DESC, p.name`,
      params,
    );
    res.json({ data: rows });
  }),
);

/** Manual adjustments and opening balances go through the stock ledger (immutable). */
inventoryRouter.post(
  '/stock-movements',
  guardModule('inventory'),
  ah(async (req, res) => {
    const input = z
      .object({
        product_id: z.coerce.number().int(),
        warehouse_id: z.coerce.number().int(),
        type: z.enum(['adjustment', 'opening']),
        quantity: z.coerce.number().refine((n) => n !== 0, 'Quantity cannot be zero'),
        unit_cost: z.preprocess((v) => (v === '' ? undefined : v), z.coerce.number().min(0).optional()),
        reference: z.string().max(200).nullable().optional(),
        note: z.string().max(2000).nullable().optional(),
      })
      .parse(req.body);
    await tx(async (c) => {
      await moveStock(c, {
        productId: input.product_id,
        warehouseId: input.warehouse_id,
        quantity: input.quantity,
        unitCost: input.unit_cost,
        type: input.type,
        reference: input.reference ?? 'Manual adjustment',
        note: input.note ?? undefined,
        userId: req.user?.id,
      });
      await audit(c, req.user?.id, 'create', 'stock-movements', null, input);
    });
    res.status(201).json({ ok: true });
  }),
);
crudRouter({ ...stockMovements, readonlyEntity: true }, inventoryRouter);

/** Move stock between two warehouses in one transaction. */
inventoryRouter.post(
  '/stock-transfers',
  guardModule('inventory'),
  ah(async (req, res) => {
    const input = z
      .object({
        product_id: z.coerce.number().int(),
        from_warehouse_id: z.coerce.number().int(),
        to_warehouse_id: z.coerce.number().int(),
        quantity: z.coerce.number().positive(),
        note: z.string().max(2000).nullable().optional(),
      })
      .parse(req.body);
    if (input.from_warehouse_id === input.to_warehouse_id) throw badRequest('Choose two different warehouses');
    const ref = await tx(async (c) => {
      const reference = await nextNumber('transfer', c);
      await moveStock(c, { productId: input.product_id, warehouseId: input.from_warehouse_id, quantity: -input.quantity, type: 'transfer', reference, userId: req.user?.id });
      await moveStock(c, { productId: input.product_id, warehouseId: input.to_warehouse_id, quantity: input.quantity, type: 'transfer', reference, userId: req.user?.id });
      await audit(c, req.user?.id, 'transfer', 'stock-movements', reference, input);
      return reference;
    });
    res.status(201).json({ reference: ref });
  }),
);
