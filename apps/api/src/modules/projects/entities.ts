import type { EntityDef } from '../../core/entity.js';

export const projects: EntityDef = {
  key: 'projects',
  table: 'projects',
  module: 'projects',
  label: 'Projects',
  singular: 'Project',
  labelSql: "code || ' · ' || name",
  searchable: ['code', 'name', 'description'],
  dateField: 'start_date',
  fields: [
    { name: 'code', label: 'Code', type: 'string', sequence: 'project', list: true },
    { name: 'name', label: 'Name', type: 'string', required: true, list: true },
    { name: 'customer_id', label: 'Customer', type: 'ref', ref: 'customers', list: true },
    { name: 'manager_id', label: 'Project manager', type: 'ref', ref: 'employees', list: true },
    { name: 'status', label: 'Status', type: 'enum', options: ['planning', 'active', 'on_hold', 'completed', 'cancelled'], default: 'planning', list: true },
    { name: 'start_date', label: 'Start', type: 'date', list: true },
    { name: 'end_date', label: 'End', type: 'date', list: true },
    { name: 'budget', label: 'Budget', type: 'money', default: 0, min: 0, list: true },
    {
      name: 'progress',
      label: 'Progress %',
      type: 'integer',
      readonly: true,
      list: true,
      virtual:
        "SELECT COALESCE(ROUND(100.0 * COUNT(*) FILTER (WHERE pt.status = 'done') / NULLIF(COUNT(*),0)),0)::int FROM project_tasks pt WHERE pt.project_id = t.id",
    },
    { name: 'description', label: 'Description', type: 'text' },
  ],
};

export const tasks: EntityDef = {
  key: 'tasks',
  table: 'project_tasks',
  module: 'projects',
  label: 'Tasks',
  singular: 'Task',
  labelSql: 'title',
  searchable: ['title', 'description'],
  dateField: 'due_date',
  defaultSort: 'due_date asc',
  fields: [
    { name: 'title', label: 'Title', type: 'string', required: true, list: true },
    { name: 'project_id', label: 'Project', type: 'ref', ref: 'projects', required: true, list: true },
    { name: 'assignee_id', label: 'Assignee', type: 'ref', ref: 'employees', list: true },
    { name: 'status', label: 'Status', type: 'enum', options: ['todo', 'in_progress', 'review', 'done'], default: 'todo', list: true },
    { name: 'priority', label: 'Priority', type: 'enum', options: ['low', 'medium', 'high', 'urgent'], default: 'medium', list: true },
    { name: 'due_date', label: 'Due', type: 'date', list: true },
    { name: 'estimated_hours', label: 'Estimated hours', type: 'number', default: 0, min: 0 },
    { name: 'logged_hours', label: 'Logged hours', type: 'number', default: 0, min: 0, list: true },
    { name: 'description', label: 'Description', type: 'text' },
  ],
};
