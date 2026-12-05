import { z, type ZodTypeAny } from 'zod';
import type { Module } from './rbac.js';

export type FieldType = 'string' | 'text' | 'email' | 'number' | 'integer' | 'money' | 'boolean' | 'date' | 'enum' | 'ref';

export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: readonly string[]; // enum values
  ref?: string; // entity key for 'ref' fields
  default?: unknown;
  min?: number;
  max?: number;
  /** Show in list tables (default true for the first few fields). */
  list?: boolean;
  /** Not writable through the API (computed or system-managed). */
  readonly?: boolean;
  /** Computed in SQL; not a real column. */
  virtual?: string;
  /** Auto-generated from a sequence when left blank. */
  sequence?: string;
}

export interface EntityDef {
  key: string; // URL segment and metadata key, e.g. "customers"
  table: string;
  module: Module;
  label: string; // plural, e.g. "Customers"
  singular: string;
  /** SQL expression (unqualified columns) used as a display label for references. */
  labelSql: string;
  fields: FieldDef[];
  searchable: string[];
  defaultSort?: string;
  /** Immutable ledgers only allow create + read. */
  immutable?: boolean;
  /** Read-only through the generic API (written by business actions instead). */
  readonlyEntity?: boolean;
  /** Fields used for date-range filters (?from=&to=). */
  dateField?: string;
  /** Allow transforming input before insert/update. */
  beforeSave?: (data: Record<string, any>, mode: 'create' | 'update') => Record<string, any>;
}

function fieldSchema(f: FieldDef): ZodTypeAny {
  let s: ZodTypeAny;
  switch (f.type) {
    case 'string':
    case 'text':
      s = z.string().trim().max(f.type === 'text' ? 10000 : 500);
      break;
    case 'email':
      s = z.union([z.string().trim().email(), z.literal('')]).transform((v) => (v === '' ? null : v));
      break;
    case 'number':
    case 'money': {
      let n = z.coerce.number();
      if (f.min !== undefined) n = n.min(f.min);
      if (f.max !== undefined) n = n.max(f.max);
      s = n;
      break;
    }
    case 'integer':
    case 'ref': {
      let n = z.coerce.number().int();
      if (f.min !== undefined) n = n.min(f.min);
      if (f.max !== undefined) n = n.max(f.max);
      s = n;
      break;
    }
    case 'boolean':
      s = z.boolean();
      break;
    case 'date':
      s = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');
      break;
    case 'enum':
      s = z.enum(f.options as [string, ...string[]]);
      break;
  }
  return s;
}

/** Build zod schemas for create and update from an entity definition. */
export function schemasFor(def: EntityDef) {
  const shape: Record<string, ZodTypeAny> = {};
  for (const f of def.fields) {
    if (f.readonly || f.virtual) continue;
    let s = fieldSchema(f);
    // Empty strings from forms mean "no value" for optional fields
    if (!f.required || f.sequence) {
      s = z.preprocess((v) => (v === '' ? null : v), s.nullable().optional());
    }
    shape[f.name] = s;
  }
  const create = z.object(shape).strip();
  return { create, update: create.partial() };
}

export const writableFields = (def: EntityDef) => def.fields.filter((f) => !f.readonly && !f.virtual);
