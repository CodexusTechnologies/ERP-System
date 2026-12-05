import { badRequest } from '../../core/errors.js';
import type { EntityDef } from '../../core/entity.js';

export const productCategories: EntityDef = {
  key: 'product-categories',
  table: 'product_categories',
  module: 'inventory',
  label: 'Product Categories',
  singular: 'Product Category',
  labelSql: 'name',
  searchable: ['name'],
  defaultSort: 'name asc',
  fields: [
    { name: 'name', label: 'Name', type: 'string', required: true, list: true },
    { name: 'description', label: 'Description', type: 'text', list: true },
    {
      name: 'product_count',
      label: 'Products',
      type: 'integer',
      readonly: true,
      list: true,
      virtual: 'SELECT COUNT(*)::int FROM products p WHERE p.category_id = t.id',
    },
  ],
};

export const products: EntityDef = {
  key: 'products',
  table: 'products',
  module: 'inventory',
  label: 'Products',
  singular: 'Product',
  labelSql: "sku || ' · ' || name",
  searchable: ['sku', 'name', 'barcode'],
  defaultSort: 'name asc',
  fields: [
    { name: 'sku', label: 'SKU', type: 'string', required: true, list: true },
    { name: 'name', label: 'Name', type: 'string', required: true, list: true },
    { name: 'category_id', label: 'Category', type: 'ref', ref: 'product-categories', list: true },
    { name: 'type', label: 'Type', type: 'enum', options: ['goods', 'service', 'raw_material'], default: 'goods', list: true },
    { name: 'uom', label: 'Unit', type: 'string', default: 'pcs' },
    { name: 'cost_price', label: 'Cost price', type: 'money', default: 0, min: 0, list: true },
    { name: 'sale_price', label: 'Sale price', type: 'money', default: 0, min: 0, list: true },
    { name: 'tax_rate', label: 'Tax rate %', type: 'number', default: 0, min: 0, max: 100 },
    { name: 'reorder_level', label: 'Reorder level', type: 'number', default: 0, min: 0 },
    {
      name: 'on_hand',
      label: 'On hand',
      type: 'number',
      readonly: true,
      list: true,
      virtual: 'SELECT COALESCE(SUM(m.quantity),0) FROM stock_movements m WHERE m.product_id = t.id',
    },
    { name: 'barcode', label: 'Barcode', type: 'string' },
    { name: 'description', label: 'Description', type: 'text' },
    { name: 'active', label: 'Active', type: 'boolean', default: true },
  ],
};

export const warehouses: EntityDef = {
  key: 'warehouses',
  table: 'warehouses',
  module: 'inventory',
  label: 'Warehouses',
  singular: 'Warehouse',
  labelSql: 'name',
  searchable: ['code', 'name'],
  defaultSort: 'code asc',
  fields: [
    { name: 'code', label: 'Code', type: 'string', required: true, list: true },
    { name: 'name', label: 'Name', type: 'string', required: true, list: true },
    { name: 'address', label: 'Address', type: 'text', list: true },
    { name: 'is_default', label: 'Default', type: 'boolean', default: false, list: true },
    { name: 'active', label: 'Active', type: 'boolean', default: true, list: true },
  ],
};

export const stockMovements: EntityDef = {
  key: 'stock-movements',
  table: 'stock_movements',
  module: 'inventory',
  label: 'Stock Movements',
  singular: 'Stock Movement',
  labelSql: 'reference',
  searchable: ['reference', 'note'],
  immutable: true,
  dateField: 'moved_at',
  defaultSort: 'moved_at desc',
  fields: [
    { name: 'moved_at', label: 'Date', type: 'date', list: true },
    { name: 'product_id', label: 'Product', type: 'ref', ref: 'products', required: true, list: true },
    { name: 'warehouse_id', label: 'Warehouse', type: 'ref', ref: 'warehouses', required: true, list: true },
    { name: 'type', label: 'Type', type: 'enum', options: ['adjustment', 'opening', 'receipt', 'delivery', 'transfer', 'production_in', 'production_out'], required: true, list: true },
    { name: 'quantity', label: 'Quantity (+in / −out)', type: 'number', required: true, list: true },
    { name: 'unit_cost', label: 'Unit cost', type: 'money', default: 0, min: 0 },
    { name: 'reference', label: 'Reference', type: 'string', list: true },
    { name: 'note', label: 'Note', type: 'text' },
  ],
  beforeSave(data) {
    if (data.quantity === 0) throw badRequest('Quantity cannot be zero');
    return data;
  },
};
