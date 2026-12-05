import { Router } from 'express';
import { z } from 'zod';
import { crudRouter } from '../../core/crud.js';
import { createDocument, documentRouter, getDocument, isoDate, lockDoc, optDate, setStatus, type DocConfig } from '../../core/documents.js';
import { badRequest } from '../../core/errors.js';
import { addDays, today } from '../../core/util.js';
import { one, query } from '../../db/pool.js';
import { billDoc } from '../finance/docs.js';
import { defaultWarehouseId, moveStock } from '../inventory/stock.js';
import { purchaseOrders, suppliers } from './entities.js';

export const purchaseOrderDoc: DocConfig = {
  entity: purchaseOrders,
  linesTable: 'purchase_order_lines',
  sequence: 'purchase_order',
  editable: ['draft'],
  header: {
    supplier_id: z.coerce.number().int(),
    warehouse_id: z.coerce.number().int().nullable().optional(),
    order_date: isoDate.optional(),
    expected_date: optDate,
    notes: z.string().max(5000).nullable().optional(),
  },
};

export const purchasingRouter = Router();
crudRouter(suppliers, purchasingRouter);

documentRouter(
  purchaseOrderDoc,
  {
    /** Send the order to the supplier. */
    async order(id, _body, userId, db) {
      await lockDoc(purchaseOrderDoc, id, db, ['draft'], 'place');
      await setStatus(purchaseOrderDoc, id, 'ordered', db, userId);
    },

    /** Receive goods into stock at the purchase price. */
    async receive(id, _body, userId, db) {
      const po = await lockDoc<{ warehouse_id: number | null }>(purchaseOrderDoc, id, db, ['ordered'], 'receive');
      const warehouseId = po.warehouse_id ?? (await defaultWarehouseId(db));
      const lines = await query<{ product_id: number | null; quantity: number; unit_price: number; discount_pct: number }>(
        'SELECT product_id, quantity, unit_price, discount_pct FROM purchase_order_lines WHERE document_id = $1',
        [id],
        db,
      );
      for (const l of lines) {
        if (!l.product_id) continue;
        const unitCost = l.unit_price * (1 - l.discount_pct / 100);
        await moveStock(db, { productId: l.product_id, warehouseId, quantity: l.quantity, unitCost, type: 'receipt', reference: po.number, userId });
        // Keep the product cost up to date with the latest purchase price
        await query('UPDATE products SET cost_price = $1, updated_at = now() WHERE id = $2', [Math.round(unitCost * 100) / 100, l.product_id], db);
      }
      await query('UPDATE purchase_orders SET warehouse_id = $1 WHERE id = $2', [warehouseId, id], db);
      await setStatus(purchaseOrderDoc, id, 'received', db, userId);
    },

    /** Create a draft supplier bill from the order. */
    async bill(id, _body, userId, db) {
      const po = await lockDoc<{ supplier_id: number }>(purchaseOrderDoc, id, db, ['received'], 'bill');
      const existing = await one('SELECT id FROM bills WHERE purchase_order_id = $1 AND status <> $2', [id, 'void'], db);
      if (existing) throw badRequest(`${po.number} has already been billed`);
      const full = await getDocument(purchaseOrderDoc, id, db);
      const terms = await one<{ payment_terms: number }>('SELECT payment_terms FROM suppliers WHERE id = $1', [po.supplier_id], db);
      const issue = today();
      const bill = await createDocument(
        billDoc,
        {
          supplier_id: po.supplier_id,
          issue_date: issue,
          due_date: addDays(issue, terms?.payment_terms ?? 30),
          notes: `Bill for purchase order ${po.number}`,
          lines: (full.lines as any[]).map((l) => ({
            product_id: l.product_id,
            description: l.description,
            quantity: l.quantity,
            unit_price: l.unit_price,
            discount_pct: l.discount_pct,
            tax_rate: l.tax_rate,
          })),
        },
        userId,
        db,
        { purchase_order_id: id },
      );
      await setStatus(purchaseOrderDoc, id, 'billed', db, userId);
      return bill;
    },

    async cancel(id, _body, userId, db) {
      await lockDoc(purchaseOrderDoc, id, db, ['draft', 'ordered'], 'cancel');
      await setStatus(purchaseOrderDoc, id, 'cancelled', db, userId);
    },
  },
  purchasingRouter,
);
