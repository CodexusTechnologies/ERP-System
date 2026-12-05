import { Router } from 'express';
import { z } from 'zod';
import { crudRouter } from '../../core/crud.js';
import { createDocument, documentRouter, getDocument, lockDoc, optDate, setStatus, isoDate, type DocConfig } from '../../core/documents.js';
import { badRequest } from '../../core/errors.js';
import { addDays, today, round2 } from '../../core/util.js';
import { one, query } from '../../db/pool.js';
import { invoiceDoc } from '../finance/docs.js';
import { postJournal } from '../finance/posting.js';
import { defaultWarehouseId, moveStock } from '../inventory/stock.js';
import { customers, salesOrders } from './entities.js';

export const salesOrderDoc: DocConfig = {
  entity: salesOrders,
  linesTable: 'sales_order_lines',
  sequence: 'sales_order',
  editable: ['draft'],
  header: {
    customer_id: z.coerce.number().int(),
    warehouse_id: z.coerce.number().int().nullable().optional(),
    order_date: isoDate.optional(),
    delivery_date: optDate,
    notes: z.string().max(5000).nullable().optional(),
  },
};

export const salesRouter = Router();
crudRouter(customers, salesRouter);

documentRouter(
  salesOrderDoc,
  {
    async confirm(id, _body, userId, db) {
      await lockDoc(salesOrderDoc, id, db, ['draft'], 'confirm');
      await setStatus(salesOrderDoc, id, 'confirmed', db, userId);
    },

    /** Ship goods: stock out of the order's warehouse and post cost of goods sold. */
    async deliver(id, _body, userId, db) {
      const so = await lockDoc<{ warehouse_id: number | null; order_date: string }>(salesOrderDoc, id, db, ['confirmed'], 'deliver');
      const warehouseId = so.warehouse_id ?? (await defaultWarehouseId(db));
      const lines = await query<{ product_id: number; quantity: number; cost_price: number; type: string }>(
        `SELECT l.product_id, l.quantity, p.cost_price, p.type FROM sales_order_lines l
         JOIN products p ON p.id = l.product_id WHERE l.document_id = $1`,
        [id],
        db,
      );
      let cogs = 0;
      for (const l of lines) {
        if (l.type === 'service') continue;
        await moveStock(db, { productId: l.product_id, warehouseId, quantity: -l.quantity, type: 'delivery', reference: so.number, userId });
        cogs += l.quantity * l.cost_price;
      }
      if (round2(cogs) > 0) {
        await postJournal(db, {
          date: today(),
          memo: `Cost of goods delivered for ${so.number}`,
          source: 'delivery',
          sourceRef: so.number,
          userId,
          lines: [
            { account: 'cost_of_goods_sold', debit: cogs },
            { account: 'inventory', credit: cogs },
          ],
        });
      }
      await query('UPDATE sales_orders SET warehouse_id = $1 WHERE id = $2', [warehouseId, id], db);
      await setStatus(salesOrderDoc, id, 'delivered', db, userId);
    },

    /** Create a draft customer invoice from the order lines. */
    async invoice(id, _body, userId, db) {
      const so = await lockDoc<{ customer_id: number }>(salesOrderDoc, id, db, ['confirmed', 'delivered'], 'invoice');
      const existing = await one('SELECT id FROM invoices WHERE sales_order_id = $1 AND status <> $2', [id, 'void'], db);
      if (existing) throw badRequest(`${so.number} has already been invoiced`);
      const full = await getDocument(salesOrderDoc, id, db);
      const terms = await one<{ payment_terms: number }>('SELECT payment_terms FROM customers WHERE id = $1', [so.customer_id], db);
      const issue = today();
      const inv = await createDocument(
        invoiceDoc,
        {
          customer_id: so.customer_id,
          issue_date: issue,
          due_date: addDays(issue, terms?.payment_terms ?? 30),
          notes: `Invoice for sales order ${so.number}`,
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
        { sales_order_id: id },
      );
      await setStatus(salesOrderDoc, id, 'invoiced', db, userId);
      return inv;
    },

    async cancel(id, _body, userId, db) {
      await lockDoc(salesOrderDoc, id, db, ['draft', 'confirmed'], 'cancel');
      await setStatus(salesOrderDoc, id, 'cancelled', db, userId);
    },
  },
  salesRouter,
);
