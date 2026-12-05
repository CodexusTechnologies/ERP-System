import type { EntityDef } from '../../core/entity.js';

export const boms: EntityDef = {
  key: 'boms',
  table: 'boms',
  module: 'manufacturing',
  label: 'Bills of Materials',
  singular: 'Bill of Materials',
  labelSql: "code || ' · ' || name",
  searchable: ['code', 'name'],
  readonlyEntity: true, // created/updated with components via /boms routes
  defaultSort: 'code asc',
  fields: [
    { name: 'code', label: 'Code', type: 'string', readonly: true, list: true },
    { name: 'name', label: 'Name', type: 'string', required: true, list: true },
    { name: 'product_id', label: 'Finished product', type: 'ref', ref: 'products', required: true, list: true },
    { name: 'output_qty', label: 'Output quantity', type: 'number', default: 1, list: true },
    {
      name: 'unit_cost',
      label: 'Material cost / unit',
      type: 'money',
      readonly: true,
      list: true,
      virtual:
        'SELECT ROUND(COALESCE(SUM(bl.quantity * p.cost_price),0) / t.output_qty, 2) FROM bom_lines bl JOIN products p ON p.id = bl.component_id WHERE bl.bom_id = t.id',
    },
    { name: 'active', label: 'Active', type: 'boolean', default: true, list: true },
    { name: 'notes', label: 'Notes', type: 'text' },
  ],
};

export const workOrders: EntityDef = {
  key: 'work-orders',
  table: 'work_orders',
  module: 'manufacturing',
  label: 'Work Orders',
  singular: 'Work Order',
  labelSql: 'number',
  searchable: ['number', 'notes'],
  dateField: 'planned_start',
  fields: [
    { name: 'number', label: 'Number', type: 'string', sequence: 'work_order', list: true },
    { name: 'bom_id', label: 'Bill of materials', type: 'ref', ref: 'boms', required: true, list: true },
    { name: 'warehouse_id', label: 'Warehouse', type: 'ref', ref: 'warehouses', required: true, list: true },
    { name: 'quantity', label: 'Quantity', type: 'number', required: true, min: 0.001, list: true },
    { name: 'status', label: 'Status', type: 'enum', options: ['planned', 'in_progress', 'completed', 'cancelled'], readonly: true, list: true },
    { name: 'planned_start', label: 'Planned start', type: 'date', list: true },
    { name: 'planned_end', label: 'Planned end', type: 'date', list: true },
    { name: 'notes', label: 'Notes', type: 'text' },
  ],
};
