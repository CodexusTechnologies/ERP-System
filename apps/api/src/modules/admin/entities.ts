import type { EntityDef } from '../../core/entity.js';
import { ROLES } from '../../core/rbac.js';

/** Users are listed generically; create/update go through /users routes (password hashing). */
export const users: EntityDef = {
  key: 'users',
  table: 'users',
  module: 'admin',
  label: 'Users',
  singular: 'User',
  labelSql: 'name',
  searchable: ['name', 'email'],
  readonlyEntity: true,
  defaultSort: 'name asc',
  fields: [
    { name: 'name', label: 'Name', type: 'string', required: true, list: true },
    { name: 'email', label: 'Email', type: 'email', required: true, list: true },
    { name: 'role', label: 'Role', type: 'enum', options: ROLES, required: true, list: true },
    { name: 'active', label: 'Active', type: 'boolean', default: true, list: true },
    { name: 'last_login_at', label: 'Last login', type: 'date', readonly: true, list: true },
  ],
};
