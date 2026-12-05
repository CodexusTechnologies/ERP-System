import type { EntityDef } from '../../core/entity.js';

export const accounts: EntityDef = {
  key: 'accounts',
  table: 'accounts',
  module: 'finance',
  label: 'Chart of Accounts',
  singular: 'Account',
  labelSql: "code || ' · ' || name",
  searchable: ['code', 'name'],
  defaultSort: 'code asc',
  fields: [
    { name: 'code', label: 'Code', type: 'string', required: true, list: true },
    { name: 'name', label: 'Name', type: 'string', required: true, list: true },
    { name: 'type', label: 'Type', type: 'enum', options: ['asset', 'liability', 'equity', 'income', 'expense'], required: true, list: true },
    { name: 'parent_id', label: 'Parent account', type: 'ref', ref: 'accounts' },
    {
      name: 'balance',
      label: 'Balance',
      type: 'money',
      readonly: true,
      list: true,
      virtual: `SELECT CASE WHEN t.type IN ('asset','expense')
                  THEN COALESCE(SUM(l.debit - l.credit),0)
                  ELSE COALESCE(SUM(l.credit - l.debit),0) END
                FROM journal_lines l WHERE l.account_id = t.id`,
    },
    { name: 'system_key', label: 'System key', type: 'string', readonly: true },
    { name: 'description', label: 'Description', type: 'text' },
    { name: 'active', label: 'Active', type: 'boolean', default: true, list: true },
  ],
};

const docFields = (party: 'customer' | 'supplier') => [
  { name: 'number', label: 'Number', type: 'string' as const, readonly: true, list: true },
  party === 'customer'
    ? { name: 'customer_id', label: 'Customer', type: 'ref' as const, ref: 'customers', required: true, list: true }
    : { name: 'supplier_id', label: 'Supplier', type: 'ref' as const, ref: 'suppliers', required: true, list: true },
  { name: 'issue_date', label: 'Issue date', type: 'date' as const, list: true },
  { name: 'due_date', label: 'Due date', type: 'date' as const, list: true },
  { name: 'status', label: 'Status', type: 'enum' as const, options: ['draft', 'issued', 'partial', 'paid', 'void'], readonly: true, list: true },
  { name: 'notes', label: 'Notes', type: 'text' as const },
  { name: 'total', label: 'Total', type: 'money' as const, readonly: true, list: true },
  { name: 'amount_paid', label: 'Paid', type: 'money' as const, readonly: true, list: true },
];

export const invoices: EntityDef = {
  key: 'invoices',
  table: 'invoices',
  module: 'finance',
  label: 'Customer Invoices',
  singular: 'Invoice',
  labelSql: 'number',
  searchable: ['number', 'notes'],
  readonlyEntity: true,
  dateField: 'issue_date',
  fields: [...docFields('customer'), { name: 'sales_order_id', label: 'Sales order', type: 'ref', ref: 'sales-orders' }],
};

export const bills: EntityDef = {
  key: 'bills',
  table: 'bills',
  module: 'finance',
  label: 'Supplier Bills',
  singular: 'Bill',
  labelSql: 'number',
  searchable: ['number', 'supplier_ref', 'notes'],
  readonlyEntity: true,
  dateField: 'issue_date',
  fields: [
    ...docFields('supplier'),
    { name: 'supplier_ref', label: 'Supplier reference', type: 'string' },
    { name: 'purchase_order_id', label: 'Purchase order', type: 'ref', ref: 'purchase-orders' },
  ],
};

export const payments: EntityDef = {
  key: 'payments',
  table: 'payments',
  module: 'finance',
  label: 'Payments',
  singular: 'Payment',
  labelSql: 'number',
  searchable: ['number', 'reference'],
  readonlyEntity: true,
  dateField: 'payment_date',
  fields: [
    { name: 'number', label: 'Number', type: 'string', readonly: true, list: true },
    { name: 'payment_date', label: 'Date', type: 'date', list: true },
    { name: 'direction', label: 'Direction', type: 'enum', options: ['in', 'out'], list: true },
    { name: 'customer_id', label: 'Customer', type: 'ref', ref: 'customers', list: true },
    { name: 'supplier_id', label: 'Supplier', type: 'ref', ref: 'suppliers', list: true },
    { name: 'invoice_id', label: 'Invoice', type: 'ref', ref: 'invoices' },
    { name: 'bill_id', label: 'Bill', type: 'ref', ref: 'bills' },
    { name: 'method', label: 'Method', type: 'enum', options: ['cash', 'bank_transfer', 'card', 'cheque', 'online'], list: true },
    { name: 'amount', label: 'Amount', type: 'money', list: true },
    { name: 'reference', label: 'Reference', type: 'string' },
  ],
};

export const journalEntries: EntityDef = {
  key: 'journal-entries',
  table: 'journal_entries',
  module: 'finance',
  label: 'Journal Entries',
  singular: 'Journal Entry',
  labelSql: 'number',
  searchable: ['number', 'memo', 'source_ref'],
  readonlyEntity: true,
  dateField: 'entry_date',
  fields: [
    { name: 'number', label: 'Number', type: 'string', readonly: true, list: true },
    { name: 'entry_date', label: 'Date', type: 'date', list: true },
    { name: 'memo', label: 'Memo', type: 'string', list: true },
    { name: 'source', label: 'Source', type: 'string', readonly: true, list: true },
    { name: 'source_ref', label: 'Source ref', type: 'string', readonly: true, list: true },
    { name: 'total', label: 'Amount', type: 'money', readonly: true, list: true },
  ],
};
