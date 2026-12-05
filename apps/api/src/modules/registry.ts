import type { EntityDef } from '../core/entity.js';
import { users } from './admin/entities.js';
import { activities, deals } from './crm/entities.js';
import { accounts, bills, invoices, journalEntries, payments } from './finance/entities.js';
import { departments, employees, leaveRequests, payrollRuns } from './hr/entities.js';
import { productCategories, products, stockMovements, warehouses } from './inventory/entities.js';
import { boms, workOrders } from './manufacturing/entities.js';
import { projects, tasks } from './projects/entities.js';
import { purchaseOrders, suppliers } from './purchasing/entities.js';
import { customers, salesOrders } from './sales/entities.js';

/** Every entity known to the platform. The web client renders list/forms from this metadata. */
export const ENTITIES: EntityDef[] = [
  deals,
  activities,
  customers,
  salesOrders,
  suppliers,
  purchaseOrders,
  productCategories,
  products,
  warehouses,
  stockMovements,
  accounts,
  invoices,
  bills,
  payments,
  journalEntries,
  departments,
  employees,
  leaveRequests,
  payrollRuns,
  projects,
  tasks,
  boms,
  workOrders,
  users,
];

const byKey = new Map(ENTITIES.map((e) => [e.key, e]));

export function getEntity(key: string): EntityDef {
  const e = byKey.get(key);
  if (!e) throw new Error(`Unknown entity ${key}`);
  return e;
}

/** Public metadata (no SQL) for the client. */
export function entityMeta() {
  return ENTITIES.map((e) => ({
    key: e.key,
    module: e.module,
    label: e.label,
    singular: e.singular,
    immutable: !!e.immutable,
    readonlyEntity: !!e.readonlyEntity,
    dateField: e.dateField ?? null,
    fields: e.fields.map(({ virtual, ...f }) => ({ ...f, readonly: f.readonly || !!virtual })),
  }));
}
