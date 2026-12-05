import { badRequest } from '../../core/errors.js';
import type { EntityDef } from '../../core/entity.js';

export const departments: EntityDef = {
  key: 'departments',
  table: 'departments',
  module: 'hr',
  label: 'Departments',
  singular: 'Department',
  labelSql: 'name',
  searchable: ['name'],
  defaultSort: 'name asc',
  fields: [
    { name: 'name', label: 'Name', type: 'string', required: true, list: true },
    { name: 'manager_id', label: 'Manager', type: 'ref', ref: 'employees', list: true },
    {
      name: 'headcount',
      label: 'Headcount',
      type: 'integer',
      readonly: true,
      list: true,
      virtual: "SELECT COUNT(*)::int FROM employees e WHERE e.department_id = t.id AND e.status <> 'terminated'",
    },
  ],
};

export const employees: EntityDef = {
  key: 'employees',
  table: 'employees',
  module: 'hr',
  label: 'Employees',
  singular: 'Employee',
  labelSql: "first_name || ' ' || last_name",
  searchable: ['employee_no', 'first_name', 'last_name', 'email', 'job_title'],
  defaultSort: 'employee_no asc',
  fields: [
    { name: 'employee_no', label: 'Employee #', type: 'string', sequence: 'employee', list: true },
    { name: 'first_name', label: 'First name', type: 'string', required: true, list: true },
    { name: 'last_name', label: 'Last name', type: 'string', required: true, list: true },
    { name: 'email', label: 'Email', type: 'email', list: true },
    { name: 'phone', label: 'Phone', type: 'string' },
    { name: 'department_id', label: 'Department', type: 'ref', ref: 'departments', list: true },
    { name: 'job_title', label: 'Job title', type: 'string', list: true },
    { name: 'employment_type', label: 'Employment type', type: 'enum', options: ['full_time', 'part_time', 'contract', 'intern'], default: 'full_time' },
    { name: 'hire_date', label: 'Hire date', type: 'date' },
    { name: 'base_salary', label: 'Monthly base salary', type: 'money', default: 0, min: 0 },
    { name: 'status', label: 'Status', type: 'enum', options: ['active', 'on_leave', 'terminated'], default: 'active', list: true },
    { name: 'user_id', label: 'System user', type: 'ref', ref: 'users' },
  ],
};

export const leaveRequests: EntityDef = {
  key: 'leave-requests',
  table: 'leave_requests',
  module: 'hr',
  label: 'Leave Requests',
  singular: 'Leave Request',
  labelSql: "leave_type || ' ' || start_date",
  searchable: ['reason'],
  dateField: 'start_date',
  fields: [
    { name: 'employee_id', label: 'Employee', type: 'ref', ref: 'employees', required: true, list: true },
    { name: 'leave_type', label: 'Type', type: 'enum', options: ['annual', 'sick', 'casual', 'maternity', 'paternity', 'unpaid'], required: true, list: true },
    { name: 'start_date', label: 'From', type: 'date', required: true, list: true },
    { name: 'end_date', label: 'To', type: 'date', required: true, list: true },
    { name: 'days', label: 'Days', type: 'number', readonly: true, list: true },
    { name: 'reason', label: 'Reason', type: 'text' },
    { name: 'status', label: 'Status', type: 'enum', options: ['pending', 'approved', 'rejected', 'cancelled'], readonly: true, list: true },
  ],
  beforeSave(data) {
    if (data.start_date && data.end_date) {
      const ms = Date.parse(data.end_date) - Date.parse(data.start_date);
      if (ms < 0) throw badRequest('End date must be on or after start date');
      data.days = Math.round(ms / 86400000) + 1;
    }
    return data;
  },
};

export const payrollRuns: EntityDef = {
  key: 'payroll-runs',
  table: 'payroll_runs',
  module: 'hr',
  label: 'Payroll Runs',
  singular: 'Payroll Run',
  labelSql: 'number',
  searchable: ['number'],
  readonlyEntity: true,
  dateField: 'period_start',
  fields: [
    { name: 'number', label: 'Number', type: 'string', readonly: true, list: true },
    { name: 'period_start', label: 'Period start', type: 'date', list: true },
    { name: 'period_end', label: 'Period end', type: 'date', list: true },
    { name: 'status', label: 'Status', type: 'enum', options: ['draft', 'approved', 'paid'], readonly: true, list: true },
    { name: 'total_gross', label: 'Gross', type: 'money', readonly: true, list: true },
    { name: 'total_deductions', label: 'Deductions', type: 'money', readonly: true, list: true },
    { name: 'total_net', label: 'Net pay', type: 'money', readonly: true, list: true },
  ],
};
