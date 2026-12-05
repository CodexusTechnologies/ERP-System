import { badRequest } from '../../core/errors.js';
import { nowTs, round3 } from '../../core/util.js';
import { one, query, type Db } from '../../db/pool.js';

export type MovementType = 'receipt' | 'delivery' | 'adjustment' | 'transfer' | 'production_in' | 'production_out' | 'opening';

export async function defaultWarehouseId(db: Db): Promise<number> {
  const w = await one<{ id: number }>('SELECT id FROM warehouses WHERE active ORDER BY is_default DESC, id LIMIT 1', [], db);
  if (!w) throw badRequest('No warehouse configured — create one under Inventory › Warehouses');
  return w.id;
}

export async function onHand(db: Db, productId: number, warehouseId: number): Promise<number> {
  const r = await one<{ q: number }>(
    'SELECT COALESCE(SUM(quantity),0) AS q FROM stock_movements WHERE product_id = $1 AND warehouse_id = $2',
    [productId, warehouseId],
    db,
  );
  return round3(Number(r?.q ?? 0));
}

export interface Move {
  productId: number;
  warehouseId: number;
  quantity: number; // signed
  type: MovementType;
  unitCost?: number;
  reference?: string;
  note?: string;
  userId?: number;
}

/** Record a stock movement. Outgoing moves are rejected when they would make stock negative. */
export async function moveStock(db: Db, m: Move) {
  const product = await one<{ type: string; sku: string; name: string; cost_price: number }>(
    'SELECT type, sku, name, cost_price FROM products WHERE id = $1 FOR UPDATE',
    [m.productId],
    db,
  );
  if (!product) throw badRequest(`Product ${m.productId} not found`);
  if (product.type === 'service') return; // services are not stocked
  if (m.quantity < 0) {
    const available = await onHand(db, m.productId, m.warehouseId);
    if (available + m.quantity < -0.0005) {
      throw badRequest(`Insufficient stock for ${product.sku} · ${product.name}: need ${-m.quantity}, available ${available}`);
    }
  }
  await query(
    `INSERT INTO stock_movements (product_id, warehouse_id, quantity, unit_cost, type, reference, note, created_by, moved_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [m.productId, m.warehouseId, m.quantity, m.unitCost ?? product.cost_price, m.type, m.reference ?? null, m.note ?? null, m.userId ?? null, nowTs()],
    db,
  );
}
