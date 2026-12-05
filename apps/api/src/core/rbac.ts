export const ROLES = ['admin', 'manager', 'accountant', 'sales', 'purchasing', 'warehouse', 'hr', 'viewer'] as const;
export type Role = (typeof ROLES)[number];

export const MODULES = [
  'crm',
  'sales',
  'purchasing',
  'inventory',
  'finance',
  'hr',
  'projects',
  'manufacturing',
  'admin',
] as const;
export type Module = (typeof MODULES)[number];

const ALL: Role[] = [...ROLES];

/** Who can read each module. */
export const READ: Record<Module, Role[]> = {
  crm: ALL,
  sales: ALL,
  purchasing: ALL,
  inventory: ALL,
  finance: ['admin', 'manager', 'accountant', 'viewer'],
  hr: ['admin', 'manager', 'hr'],
  projects: ALL,
  manufacturing: ALL,
  admin: ['admin'],
};

/** Who can create / update / delete in each module. */
export const WRITE: Record<Module, Role[]> = {
  crm: ['admin', 'manager', 'sales'],
  sales: ['admin', 'manager', 'sales'],
  purchasing: ['admin', 'manager', 'purchasing'],
  inventory: ['admin', 'manager', 'warehouse', 'purchasing'],
  finance: ['admin', 'manager', 'accountant'],
  hr: ['admin', 'manager', 'hr'],
  projects: ['admin', 'manager'],
  manufacturing: ['admin', 'manager', 'warehouse'],
  admin: ['admin'],
};

export const can = (role: Role, module: Module, mode: 'read' | 'write') =>
  (mode === 'read' ? READ : WRITE)[module].includes(role);

export function permissionsFor(role: Role) {
  return Object.fromEntries(MODULES.map((m) => [m, { read: can(role, m, 'read'), write: can(role, m, 'write') }]));
}
