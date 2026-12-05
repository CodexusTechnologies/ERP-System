import {
  BarChart3,
  Boxes,
  Factory,
  FolderKanban,
  Handshake,
  LayoutDashboard,
  Landmark,
  Settings,
  ShoppingCart,
  Truck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Module } from './session';

export interface NavItem {
  label: string;
  to: string;
}
export interface NavSection {
  label: string;
  icon: LucideIcon;
  module?: Module;
  to?: string;
  items?: NavItem[];
}

export const NAV: NavSection[] = [
  { label: 'Dashboard', icon: LayoutDashboard, to: '/' },
  {
    label: 'CRM',
    icon: Handshake,
    module: 'crm',
    items: [
      { label: 'Pipeline', to: '/crm/pipeline' },
      { label: 'Deals', to: '/deals' },
      { label: 'Activities', to: '/activities' },
    ],
  },
  {
    label: 'Sales',
    icon: ShoppingCart,
    module: 'sales',
    items: [
      { label: 'Sales Orders', to: '/sales-orders' },
      { label: 'Customers', to: '/customers' },
    ],
  },
  {
    label: 'Purchasing',
    icon: Truck,
    module: 'purchasing',
    items: [
      { label: 'Purchase Orders', to: '/purchase-orders' },
      { label: 'Suppliers', to: '/suppliers' },
    ],
  },
  {
    label: 'Inventory',
    icon: Boxes,
    module: 'inventory',
    items: [
      { label: 'Stock Levels', to: '/inventory/stock' },
      { label: 'Products', to: '/products' },
      { label: 'Categories', to: '/product-categories' },
      { label: 'Warehouses', to: '/warehouses' },
      { label: 'Stock Movements', to: '/stock-movements' },
    ],
  },
  {
    label: 'Manufacturing',
    icon: Factory,
    module: 'manufacturing',
    items: [
      { label: 'Work Orders', to: '/work-orders' },
      { label: 'Bills of Materials', to: '/boms' },
    ],
  },
  {
    label: 'Finance',
    icon: Landmark,
    module: 'finance',
    items: [
      { label: 'Customer Invoices', to: '/invoices' },
      { label: 'Supplier Bills', to: '/bills' },
      { label: 'Payments', to: '/payments' },
      { label: 'Journal Entries', to: '/journal-entries' },
      { label: 'Chart of Accounts', to: '/accounts' },
    ],
  },
  {
    label: 'Human Resources',
    icon: Users,
    module: 'hr',
    items: [
      { label: 'Employees', to: '/employees' },
      { label: 'Departments', to: '/departments' },
      { label: 'Leave Requests', to: '/leave-requests' },
      { label: 'Payroll', to: '/payroll-runs' },
    ],
  },
  {
    label: 'Projects',
    icon: FolderKanban,
    module: 'projects',
    items: [
      { label: 'Projects', to: '/projects' },
      { label: 'Tasks', to: '/tasks' },
    ],
  },
  { label: 'Reports', icon: BarChart3, to: '/reports' },
  {
    label: 'Administration',
    icon: Settings,
    module: 'admin',
    items: [
      { label: 'Users & Roles', to: '/users' },
      { label: 'Company Settings', to: '/settings' },
      { label: 'Audit Log', to: '/audit-log' },
    ],
  },
];
