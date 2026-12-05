import { Router } from 'express';
import { requirePerm } from '../../core/auth.js';
import { ah } from '../../core/errors.js';
import { can } from '../../core/rbac.js';
import { round2, today } from '../../core/util.js';
import { one, query } from '../../db/pool.js';

export const reportsRouter = Router();

const dateRange = (q: any) => {
  const to = typeof q.to === 'string' ? q.to : today();
  const from = typeof q.from === 'string' ? q.from : `${to.slice(0, 4)}-01-01`;
  return { from, to };
};

/** Executive dashboard: KPIs, trends and work queues across all modules the user can see. */
reportsRouter.get(
  '/dashboard',
  ah(async (req, res) => {
    const role = req.user!.role;
    const t = today();
    const monthStart = t.slice(0, 8) + '01';
    const out: Record<string, unknown> = {};

    if (can(role, 'sales', 'read') || can(role, 'finance', 'read')) {
      out.kpis = await one(
        `SELECT
          (SELECT COALESCE(SUM(total - tax_total),0) FROM invoices WHERE status NOT IN ('draft','void') AND issue_date >= $1) AS revenue_mtd,
          (SELECT COALESCE(SUM(total - tax_total),0) FROM invoices WHERE status NOT IN ('draft','void') AND issue_date >= date_trunc('year', $2::date)) AS revenue_ytd,
          (SELECT COALESCE(SUM(total - amount_paid),0) FROM invoices WHERE status IN ('issued','partial')) AS receivables,
          (SELECT COALESCE(SUM(total - amount_paid),0) FROM invoices WHERE status IN ('issued','partial') AND due_date < $2) AS overdue_receivables,
          (SELECT COALESCE(SUM(total - amount_paid),0) FROM bills WHERE status IN ('issued','partial')) AS payables,
          (SELECT COUNT(*)::int FROM sales_orders WHERE status IN ('confirmed')) AS open_sales_orders,
          (SELECT COUNT(*)::int FROM purchase_orders WHERE status IN ('ordered')) AS open_purchase_orders,
          (SELECT COALESCE(SUM(m.quantity * p.cost_price),0) FROM stock_movements m JOIN products p ON p.id = m.product_id) AS inventory_value,
          (SELECT COUNT(*)::int FROM customers WHERE active) AS active_customers,
          (SELECT COALESCE(SUM(l.debit - l.credit),0) FROM journal_lines l JOIN accounts a ON a.id = l.account_id WHERE a.system_key = 'bank') AS cash_balance`,
        [monthStart, t],
      );
      out.revenue_trend = await query(
        `WITH months AS (
           SELECT generate_series(date_trunc('month', $1::date) - interval '11 months', date_trunc('month', $1::date), interval '1 month')::date AS m)
         SELECT to_char(m, 'YYYY-MM') AS month,
           COALESCE((SELECT SUM(total - tax_total) FROM invoices i WHERE i.status NOT IN ('draft','void') AND date_trunc('month', i.issue_date) = m),0) AS revenue,
           COALESCE((SELECT SUM(total - tax_total) FROM bills b WHERE b.status NOT IN ('draft','void') AND date_trunc('month', b.issue_date) = m),0) AS purchases
         FROM months ORDER BY m`,
        [t],
      );
      out.top_customers = await query(
        `SELECT c.id, c.name, SUM(i.total - i.tax_total) AS revenue, COUNT(*)::int AS invoices
         FROM invoices i JOIN customers c ON c.id = i.customer_id
         WHERE i.status NOT IN ('draft','void') AND i.issue_date >= date_trunc('year', $1::date)
         GROUP BY c.id ORDER BY revenue DESC LIMIT 5`,
        [t],
      );
      out.top_products = await query(
        `SELECT p.id, p.sku, p.name, SUM(l.quantity) AS quantity, SUM(l.line_total) AS revenue
         FROM invoice_lines l JOIN invoices i ON i.id = l.document_id JOIN products p ON p.id = l.product_id
         WHERE i.status NOT IN ('draft','void') AND i.issue_date >= date_trunc('year', $1::date)
         GROUP BY p.id ORDER BY revenue DESC LIMIT 5`,
        [t],
      );
    }
    if (can(role, 'crm', 'read')) {
      out.pipeline = await query(
        `SELECT stage, COUNT(*)::int AS count, COALESCE(SUM(value),0) AS value FROM crm_deals
         WHERE stage NOT IN ('won','lost') GROUP BY stage`,
      );
    }
    if (can(role, 'inventory', 'read')) {
      out.low_stock = await query(
        `SELECT p.id, p.sku, p.name, p.reorder_level, COALESCE(SUM(m.quantity),0) AS on_hand
         FROM products p LEFT JOIN stock_movements m ON m.product_id = p.id
         WHERE p.type <> 'service' AND p.active AND p.reorder_level > 0
         GROUP BY p.id HAVING COALESCE(SUM(m.quantity),0) <= p.reorder_level
         ORDER BY COALESCE(SUM(m.quantity),0) / NULLIF(p.reorder_level,0) LIMIT 8`,
      );
    }
    if (can(role, 'hr', 'read')) {
      out.hr = await one(
        `SELECT (SELECT COUNT(*)::int FROM employees WHERE status = 'active') AS active_employees,
                (SELECT COUNT(*)::int FROM leave_requests WHERE status = 'pending') AS pending_leave,
                (SELECT COUNT(*)::int FROM employees WHERE status = 'on_leave') AS on_leave`,
      );
    }
    if (can(role, 'projects', 'read')) {
      out.projects = await one(
        `SELECT (SELECT COUNT(*)::int FROM projects WHERE status = 'active') AS active_projects,
                (SELECT COUNT(*)::int FROM project_tasks WHERE status <> 'done' AND due_date < $1) AS overdue_tasks`,
        [t],
      );
    }
    out.recent_activity = await query(
      `SELECT a.action, a.entity, a.entity_id, a.created_at, u.name AS user_name FROM audit_log a
       LEFT JOIN users u ON u.id = a.user_id WHERE a.action <> 'login' ORDER BY a.created_at DESC LIMIT 8`,
    );
    res.json(out);
  }),
);

/** Profit & loss for a period. */
reportsRouter.get(
  '/reports/profit-loss',
  requirePerm('finance', 'read'),
  ah(async (req, res) => {
    const { from, to } = dateRange(req.query);
    const rows = await query<{ code: string; name: string; type: string; amount: number }>(
      `SELECT a.code, a.name, a.type,
              CASE WHEN a.type = 'income' THEN SUM(l.credit - l.debit) ELSE SUM(l.debit - l.credit) END AS amount
       FROM journal_lines l JOIN journal_entries e ON e.id = l.entry_id JOIN accounts a ON a.id = l.account_id
       WHERE a.type IN ('income','expense') AND e.entry_date BETWEEN $1 AND $2
       GROUP BY a.id ORDER BY a.code`,
      [from, to],
    );
    const income = rows.filter((r) => r.type === 'income');
    const expenses = rows.filter((r) => r.type === 'expense');
    const totalIncome = round2(income.reduce((s, r) => s + r.amount, 0));
    const totalExpenses = round2(expenses.reduce((s, r) => s + r.amount, 0));
    res.json({ from, to, income, expenses, total_income: totalIncome, total_expenses: totalExpenses, net_profit: round2(totalIncome - totalExpenses) });
  }),
);

/** Balance sheet as at a date (current-year earnings shown inside equity). */
reportsRouter.get(
  '/reports/balance-sheet',
  requirePerm('finance', 'read'),
  ah(async (req, res) => {
    const asOf = typeof req.query.as_of === 'string' ? req.query.as_of : today();
    const rows = await query<{ code: string; name: string; type: string; amount: number }>(
      `SELECT a.code, a.name, a.type,
              CASE WHEN a.type IN ('asset','expense') THEN SUM(l.debit - l.credit) ELSE SUM(l.credit - l.debit) END AS amount
       FROM journal_lines l JOIN journal_entries e ON e.id = l.entry_id JOIN accounts a ON a.id = l.account_id
       WHERE e.entry_date <= $1 GROUP BY a.id ORDER BY a.code`,
      [asOf],
    );
    const sum = (type: string) => round2(rows.filter((r) => r.type === type).reduce((s, r) => s + r.amount, 0));
    const earnings = round2(sum('income') - sum('expense'));
    const equity = [...rows.filter((r) => r.type === 'equity'), { code: '—', name: 'Retained / current earnings', type: 'equity', amount: earnings }];
    const totalEquity = round2(sum('equity') + earnings);
    res.json({
      as_of: asOf,
      assets: rows.filter((r) => r.type === 'asset'),
      liabilities: rows.filter((r) => r.type === 'liability'),
      equity,
      total_assets: sum('asset'),
      total_liabilities: sum('liability'),
      total_equity: totalEquity,
      balanced: round2(sum('asset')) === round2(sum('liability') + totalEquity),
    });
  }),
);

reportsRouter.get(
  '/reports/trial-balance',
  requirePerm('finance', 'read'),
  ah(async (req, res) => {
    const asOf = typeof req.query.as_of === 'string' ? req.query.as_of : today();
    const rows = await query<{ debit: number; credit: number }>(
      `SELECT a.code, a.name, a.type,
              GREATEST(SUM(l.debit - l.credit),0) AS debit, GREATEST(SUM(l.credit - l.debit),0) AS credit
       FROM journal_lines l JOIN journal_entries e ON e.id = l.entry_id JOIN accounts a ON a.id = l.account_id
       WHERE e.entry_date <= $1 GROUP BY a.id HAVING SUM(l.debit - l.credit) <> 0 ORDER BY a.code`,
      [asOf],
    );
    const totalDebit = round2(rows.reduce((s, r) => s + r.debit, 0));
    const totalCredit = round2(rows.reduce((s, r) => s + r.credit, 0));
    res.json({ as_of: asOf, rows, total_debit: totalDebit, total_credit: totalCredit });
  }),
);

/** Receivables / payables ageing buckets. */
reportsRouter.get(
  '/reports/aging',
  requirePerm('finance', 'read'),
  ah(async (req, res) => {
    const kind = req.query.type === 'payables' ? 'payables' : 'receivables';
    const [table, party, partyTable] = kind === 'payables' ? ['bills', 'supplier_id', 'suppliers'] : ['invoices', 'customer_id', 'customers'];
    const rows = await query(
      `SELECT p.id, p.name,
         SUM(CASE WHEN d.due_date >= CURRENT_DATE THEN d.total - d.amount_paid ELSE 0 END) AS current,
         SUM(CASE WHEN CURRENT_DATE - d.due_date BETWEEN 1 AND 30 THEN d.total - d.amount_paid ELSE 0 END) AS d1_30,
         SUM(CASE WHEN CURRENT_DATE - d.due_date BETWEEN 31 AND 60 THEN d.total - d.amount_paid ELSE 0 END) AS d31_60,
         SUM(CASE WHEN CURRENT_DATE - d.due_date BETWEEN 61 AND 90 THEN d.total - d.amount_paid ELSE 0 END) AS d61_90,
         SUM(CASE WHEN CURRENT_DATE - d.due_date > 90 THEN d.total - d.amount_paid ELSE 0 END) AS d90_plus,
         SUM(d.total - d.amount_paid) AS total
       FROM ${table} d JOIN ${partyTable} p ON p.id = d.${party}
       WHERE d.status IN ('issued','partial') GROUP BY p.id ORDER BY total DESC`,
    );
    res.json({ type: kind, rows });
  }),
);

reportsRouter.get(
  '/reports/sales-summary',
  requirePerm('sales', 'read'),
  ah(async (req, res) => {
    const { from, to } = dateRange(req.query);
    const byMonth = await query(
      `SELECT to_char(date_trunc('month', issue_date), 'YYYY-MM') AS month, COUNT(*)::int AS invoices,
              SUM(total - tax_total) AS revenue
       FROM invoices WHERE status NOT IN ('draft','void') AND issue_date BETWEEN $1 AND $2
       GROUP BY 1 ORDER BY 1`,
      [from, to],
    );
    const byCategory = await query(
      `SELECT COALESCE(c.name, 'Uncategorised') AS category, SUM(l.line_total) AS revenue
       FROM invoice_lines l JOIN invoices i ON i.id = l.document_id
       LEFT JOIN products p ON p.id = l.product_id LEFT JOIN product_categories c ON c.id = p.category_id
       WHERE i.status NOT IN ('draft','void') AND i.issue_date BETWEEN $1 AND $2
       GROUP BY 1 ORDER BY 2 DESC`,
      [from, to],
    );
    res.json({ from, to, by_month: byMonth, by_category: byCategory });
  }),
);

reportsRouter.get(
  '/reports/inventory-valuation',
  requirePerm('inventory', 'read'),
  ah(async (_req, res) => {
    const rows = await query(
      `SELECT w.code AS warehouse, COALESCE(c.name, 'Uncategorised') AS category,
              SUM(m.quantity) AS quantity, ROUND(SUM(m.quantity * p.cost_price), 2) AS value
       FROM stock_movements m JOIN products p ON p.id = m.product_id JOIN warehouses w ON w.id = m.warehouse_id
       LEFT JOIN product_categories c ON c.id = p.category_id
       GROUP BY w.code, c.name HAVING SUM(m.quantity) <> 0 ORDER BY w.code, value DESC`,
    );
    res.json({ rows, total_value: round2(rows.reduce((s: number, r: any) => s + r.value, 0)) });
  }),
);
