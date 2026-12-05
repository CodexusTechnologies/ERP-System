import { z } from 'zod';
import { isoDate, optDate, type DocConfig } from '../../core/documents.js';
import { bills, invoices } from './entities.js';

export const invoiceDoc: DocConfig = {
  entity: invoices,
  linesTable: 'invoice_lines',
  sequence: 'invoice',
  editable: ['draft'],
  header: {
    customer_id: z.coerce.number().int(),
    issue_date: isoDate.optional(),
    due_date: optDate,
    notes: z.string().max(5000).nullable().optional(),
  },
};

export const billDoc: DocConfig = {
  entity: bills,
  linesTable: 'bill_lines',
  sequence: 'bill',
  editable: ['draft'],
  header: {
    supplier_id: z.coerce.number().int(),
    supplier_ref: z.string().max(200).nullable().optional(),
    issue_date: isoDate.optional(),
    due_date: optDate,
    notes: z.string().max(5000).nullable().optional(),
  },
};
