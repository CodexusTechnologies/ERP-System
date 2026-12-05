import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { computeTotals } from '../src/core/documents.js';
import { migrate } from '../src/db/migrate.js';
import { pool } from '../src/db/pool.js';
import { DEMO_PASSWORD, seed } from '../src/db/seed.js';
import { calculatePayslip } from '../src/modules/hr/routes.js';

const app = createApp({ logging: false });
const tokens: Record<string, string> = {};

async function login(email: string) {
  const res = await request(app).post('/api/auth/login').send({ email, password: DEMO_PASSWORD });
  expect(res.status).toBe(200);
  return res.body.token as string;
}
const as = (role: string) => ({ authorization: `Bearer ${tokens[role]}` });

beforeAll(async () => {
  await migrate({ reset: true, log: false });
  await seed({ log: false });
  for (const role of ['admin', 'sales', 'accountant', 'warehouse', 'viewer', 'hr']) tokens[role] = await login(`${role}@example.com`);
});

afterAll(async () => {
  await pool.end();
});

describe('calculations', () => {
  it('computes document totals with discounts and tax', () => {
    const t = computeTotals([
      { quantity: 2, unit_price: 100, discount_pct: 10, tax_rate: 8 },
      { quantity: 1, unit_price: 50, discount_pct: 0, tax_rate: 0 },
    ]);
    expect(t.subtotal).toBe(250);
    expect(t.discount_total).toBe(20);
    expect(t.tax_total).toBe(14.4);
    expect(t.total).toBe(244.4);
    expect(t.lines[0].line_total).toBe(180);
  });

  it('calculates payslips', () => {
    expect(calculatePayslip(2000)).toEqual({ gross: 2000, allowances: 0, deductions: 160, tax: 60, net: 1780 });
    expect(calculatePayslip(1000).tax).toBe(0);
  });
});

describe('authentication & access control', () => {
  it('rejects bad credentials and anonymous requests', async () => {
    expect((await request(app).post('/api/auth/login').send({ email: 'admin@example.com', password: 'nope' })).status).toBe(401);
    expect((await request(app).get('/api/customers')).status).toBe(401);
  });

  it('returns the current user with permissions', async () => {
    const res = await request(app).get('/api/auth/me').set(as('sales'));
    expect(res.body.role).toBe('sales');
    expect(res.body.permissions.sales.write).toBe(true);
    expect(res.body.permissions.finance.read).toBe(false);
  });

  it('enforces module permissions', async () => {
    expect((await request(app).get('/api/invoices').set(as('sales'))).status).toBe(403);
    expect((await request(app).post('/api/customers').set(as('viewer')).send({ name: 'X' })).status).toBe(403);
    expect((await request(app).get('/api/employees').set(as('warehouse'))).status).toBe(403);
    expect((await request(app).get('/api/users').set(as('hr'))).status).toBe(403);
  });

  it('never exposes password hashes', async () => {
    const res = await request(app).get('/api/users').set(as('admin'));
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toContain('password_hash');
  });
});

describe('generic CRUD', () => {
  it('creates, lists, searches, updates and deletes customers', async () => {
    const created = await request(app).post('/api/customers').set(as('sales')).send({ name: 'Test Customer QA', email: 'qa@example.com' });
    expect(created.status).toBe(201);
    expect(created.body.code).toMatch(/^CUS-\d{5}$/);
    const list = await request(app).get('/api/customers?search=Customer QA').set(as('sales'));
    expect(list.body.total).toBe(1);
    const upd = await request(app).put(`/api/customers/${created.body.id}`).set(as('sales')).send({ city: 'Colombo' });
    expect(upd.body.city).toBe('Colombo');
    expect((await request(app).delete(`/api/customers/${created.body.id}`).set(as('sales'))).status).toBe(204);
  });

  it('validates input', async () => {
    const res = await request(app).post('/api/customers').set(as('sales')).send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.details).toHaveProperty('name');
  });
});

describe('order-to-cash', () => {
  it('runs sales order → delivery → invoice → payment and keeps the ledger balanced', async () => {
    const product = (await request(app).get('/api/products?search=ErgoFlex').set(as('admin'))).body.data[0];
    const customer = (await request(app).get('/api/customers?pageSize=1').set(as('admin'))).body.data[0];
    const before = product.on_hand;

    const so = await request(app)
      .post('/api/sales-orders')
      .set(as('sales'))
      .send({ customer_id: customer.id, lines: [{ product_id: product.id, quantity: 3, unit_price: 200, tax_rate: 10 }] });
    expect(so.status).toBe(201);
    expect(so.body.total).toBe(660);

    expect((await request(app).post(`/api/sales-orders/${so.body.id}/deliver`).set(as('sales'))).status).toBe(400); // must confirm first
    await request(app).post(`/api/sales-orders/${so.body.id}/confirm`).set(as('sales')).expect(200);
    await request(app).post(`/api/sales-orders/${so.body.id}/deliver`).set(as('sales')).expect(200);

    const after = (await request(app).get(`/api/products/${product.id}`).set(as('admin'))).body.on_hand;
    expect(after).toBe(before - 3);

    const inv = await request(app).post(`/api/sales-orders/${so.body.id}/invoice`).set(as('sales'));
    expect(inv.body.status).toBe('draft');
    await request(app).post(`/api/invoices/${inv.body.id}/issue`).set(as('accountant')).expect(200);

    const tooMuch = await request(app).post(`/api/invoices/${inv.body.id}/pay`).set(as('accountant')).send({ amount: 9999 });
    expect(tooMuch.status).toBe(400);
    const part = await request(app).post(`/api/invoices/${inv.body.id}/pay`).set(as('accountant')).send({ amount: 160 });
    expect(part.body.status).toBe('partial');
    const full = await request(app).post(`/api/invoices/${inv.body.id}/pay`).set(as('accountant')).send({ amount: 500 });
    expect(full.body.status).toBe('paid');

    const tb = (await request(app).get('/api/reports/trial-balance').set(as('accountant'))).body;
    expect(tb.total_debit).toBe(tb.total_credit);
    const bs = (await request(app).get('/api/reports/balance-sheet').set(as('accountant'))).body;
    expect(bs.balanced).toBe(true);
  });

  it('blocks deliveries without enough stock', async () => {
    const product = (await request(app).get('/api/products?search=Conference').set(as('admin'))).body.data[0];
    const customer = (await request(app).get('/api/customers?pageSize=1').set(as('admin'))).body.data[0];
    const so = await request(app)
      .post('/api/sales-orders')
      .set(as('sales'))
      .send({ customer_id: customer.id, lines: [{ product_id: product.id, quantity: 100000, unit_price: 1 }] });
    await request(app).post(`/api/sales-orders/${so.body.id}/confirm`).set(as('sales')).expect(200);
    const res = await request(app).post(`/api/sales-orders/${so.body.id}/deliver`).set(as('sales'));
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Insufficient stock/);
  });
});

describe('finance', () => {
  it('rejects unbalanced journal entries', async () => {
    const accounts = (await request(app).get('/api/accounts?pageSize=2').set(as('accountant'))).body.data;
    const res = await request(app)
      .post('/api/journal-entries')
      .set(as('accountant'))
      .send({ memo: 'bad', lines: [{ account_id: accounts[0].id, debit: 100 }, { account_id: accounts[1].id, credit: 90 }] });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/not balanced/);
  });

  it('produces a P&L consistent with the balance sheet', async () => {
    const pl = (await request(app).get('/api/reports/profit-loss').set(as('accountant'))).body;
    expect(pl.total_income).toBeGreaterThan(0);
    expect(pl.net_profit).toBeCloseTo(pl.total_income - pl.total_expenses, 2);
  });
});

describe('manufacturing & HR', () => {
  it('completes a work order, consuming components', async () => {
    const bom = (await request(app).get('/api/boms').set(as('admin'))).body.data[0];
    const wh = (await request(app).get('/api/warehouses').set(as('admin'))).body.data[0];
    const wo = await request(app).post('/api/work-orders').set(as('warehouse')).send({ bom_id: bom.id, warehouse_id: wh.id, quantity: 2 });
    expect(wo.status).toBe(201);
    const req = (await request(app).get(`/api/work-orders/${wo.body.id}/requirements`).set(as('warehouse'))).body;
    expect(req.components.length).toBe(4);
    await request(app).post(`/api/work-orders/${wo.body.id}/start`).set(as('warehouse')).expect(200);
    const done = await request(app).post(`/api/work-orders/${wo.body.id}/complete`).set(as('warehouse'));
    expect(done.body.status).toBe('completed');
  });

  it('approves leave and prevents double decisions', async () => {
    const pending = (await request(app).get('/api/leave-requests?status=pending').set(as('hr'))).body.data[0];
    await request(app).post(`/api/leave-requests/${pending.id}/approve`).set(as('hr')).expect(200);
    expect((await request(app).post(`/api/leave-requests/${pending.id}/reject`).set(as('hr'))).status).toBe(400);
  });

  it('rejects overlapping payroll periods', async () => {
    const run = (await request(app).get('/api/payroll-runs?pageSize=1').set(as('hr'))).body.data[0];
    const res = await request(app).post('/api/payroll-runs').set(as('hr')).send({ period_start: run.period_start, period_end: run.period_end });
    expect(res.status).toBe(400);
  });
});

describe('dashboard & metadata', () => {
  it('serves role-aware dashboards', async () => {
    const admin = (await request(app).get('/api/dashboard').set(as('admin'))).body;
    expect(admin.kpis.revenue_ytd).toBeGreaterThan(0);
    expect(admin.revenue_trend).toHaveLength(12);
    const wh = (await request(app).get('/api/dashboard').set(as('warehouse'))).body;
    expect(wh.hr).toBeUndefined();
  });

  it('describes entities for the client', async () => {
    const meta = (await request(app).get('/api/meta').set(as('admin'))).body;
    expect(meta.entities.map((e: any) => e.key)).toContain('products');
    expect(JSON.stringify(meta)).not.toContain('SELECT');
  });
});
