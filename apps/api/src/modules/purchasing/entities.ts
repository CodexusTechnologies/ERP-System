import type { EntityDef } from '../../core/entity.js';

export const suppliers: EntityDef = {
  key: 'suppliers',
  table: 'suppliers',
  module: 'purchasing',
  label: 'Suppliers',
  singular: 'Supplier',
  labelSql: 'name',
  searchable: ['code', 'name', 'email', 'phone', 'city'],
  defaultSort: 'name asc',
  fields: [
    { name: 'code', label: 'Code', type: 'string', sequence: 'supplier', list: true },
    { name: 'name', label: 'Name', type: 'string', required: true, list: true },
    { name: 'email', label: 'Email', type: 'email', list: true },
    { name: 'phone', label: 'Phone', type: 'string', list: true },
    { name: 'address', label: 'Address', type: 'text' },
    { name: 'city', label: 'City', type: 'string', list: true },
    { name: 'country', label: 'Country', type: 'string' },
    { name: 'tax_id', label: 'Tax ID', type: 'string' },
    { name: 'payment_terms', label: 'Payment terms (days)', type: 'integer', default: 30, min: 0 },
    {
      name: 'balance_due',
      label: 'Amount owed',
      type: 'money',
      readonly: true,
      list: true,
      virtual: "SELECT COALESCE(SUM(b.total - b.amount_paid),0) FROM bills b WHERE b.supplier_id = t.id AND b.status IN ('issued','partial')",
    },
    { name: 'active', label: 'Active', type: 'boolean', default: true, list: true },
  ],
};

export const purchaseOrders: EntityDef = {
  key: 'purchase-orders',
  table: 'purchase_orders',
  module: 'purchasing',
  label: 'Purchase Orders',
  singular: 'Purchase Order',
  labelSql: 'number',
  searchable: ['number', 'notes'],
  readonlyEntity: true,
  dateField: 'order_date',
  fields: [
    { name: 'number', label: 'Number', type: 'string', readonly: true, list: true },
    { name: 'supplier_id', label: 'Supplier', type: 'ref', ref: 'suppliers', required: true, list: true },
    { name: 'warehouse_id', label: 'Warehouse', type: 'ref', ref: 'warehouses' },
    { name: 'order_date', label: 'Order date', type: 'date', list: true },
    { name: 'expected_date', label: 'Expected date', type: 'date', list: true },
    { name: 'status', label: 'Status', type: 'enum', options: ['draft', 'ordered', 'received', 'billed', 'cancelled'], readonly: true, list: true },
    { name: 'notes', label: 'Notes', type: 'text' },
    { name: 'total', label: 'Total', type: 'money', readonly: true, list: true },
  ],
};
