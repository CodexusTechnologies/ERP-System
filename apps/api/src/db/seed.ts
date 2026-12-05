/**
 * Codexus ERP demo data.
 *
 * Creates a fictional company ("Lumina Workspace Co.") and replays ~12 months of
 * business through the real HTTP API — purchasing, receiving, manufacturing,
 * selling, delivering, invoicing, payments, payroll — so every number in the
 * ledger, stock and reports is produced by the same logic customers use.
 *
 *   npm run db:seed            (expects a migrated, empty database)
 *   npm run db:reset           (drop, migrate, seed)
 */
import bcrypt from 'bcryptjs';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { createApp } from '../app.js';
import { addDays, setClock } from '../core/util.js';
import { migrate } from './migrate.js';
import { one, pool, query } from './pool.js';

export const DEMO_PASSWORD = 'Demo@12345';

// Deterministic pseudo-random generator so every seed produces the same demo.
let s = 20261205;
const rnd = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const pick = <T>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];

const SEQUENCES: [string, string][] = [
  ['customer', 'CUS-'],
  ['supplier', 'SUP-'],
  ['employee', 'EMP-'],
  ['project', 'PRJ-'],
  ['sales_order', 'SO-'],
  ['purchase_order', 'PO-'],
  ['invoice', 'INV-'],
  ['bill', 'BILL-'],
  ['payment_in', 'RCT-'],
  ['payment_out', 'PAY-'],
  ['journal', 'JE-'],
  ['payroll', 'PR-'],
  ['bom', 'BOM-'],
  ['work_order', 'WO-'],
  ['transfer', 'TRF-'],
];

const ACCOUNTS: [string, string, string, string | null][] = [
  ['1000', 'Bank — Operating Account', 'asset', 'bank'],
  ['1010', 'Petty Cash', 'asset', null],
  ['1100', 'Accounts Receivable', 'asset', 'accounts_receivable'],
  ['1200', 'Inventory', 'asset', 'inventory'],
  ['1300', 'Input Tax Recoverable', 'asset', 'input_tax'],
  ['1500', 'Equipment & Fixtures', 'asset', null],
  ['2000', 'Accounts Payable', 'liability', 'accounts_payable'],
  ['2100', 'Sales Tax Payable', 'liability', 'tax_payable'],
  ['2200', 'Payroll Liabilities', 'liability', 'payroll_liabilities'],
  ['3000', "Owner's Equity", 'equity', 'owner_equity'],
  ['4000', 'Sales Revenue', 'income', 'sales_revenue'],
  ['4100', 'Service Revenue', 'income', null],
  ['5000', 'Cost of Goods Sold', 'expense', 'cost_of_goods_sold'],
  ['6000', 'Operating Expenses', 'expense', 'operating_expenses'],
  ['6100', 'Salaries & Wages', 'expense', 'payroll_expense'],
  ['6200', 'Rent', 'expense', null],
  ['6300', 'Marketing', 'expense', null],
];

const CATEGORIES = ['Furniture', 'Electronics', 'Accessories', 'Raw Materials', 'Services'];

// sku, name, category, type, uom, cost, price, tax, reorder, opening qty
const PRODUCTS: [string, string, string, string, string, number, number, number, number, number][] = [
  ['FUR-CHR-001', 'ErgoFlex Office Chair', 'Furniture', 'goods', 'pcs', 118, 249, 8, 30, 220],
  ['FUR-DSK-140', 'Motion Standing Desk 140cm', 'Furniture', 'goods', 'pcs', 0, 589, 8, 25, 0],
  ['FUR-TBL-240', 'Conference Table 240cm', 'Furniture', 'goods', 'pcs', 410, 899, 8, 8, 30],
  ['FUR-CAB-003', 'Mobile Filing Cabinet', 'Furniture', 'goods', 'pcs', 74, 159, 8, 30, 160],
  ['ELE-MON-27K', 'Vista 27" 4K Monitor', 'Electronics', 'goods', 'pcs', 205, 379, 8, 40, 260],
  ['ELE-DCK-USC', 'USB-C Docking Station', 'Electronics', 'goods', 'pcs', 62, 139, 8, 40, 260],
  ['ELE-HDS-NC1', 'QuietPro Noise-cancelling Headset', 'Electronics', 'goods', 'pcs', 48, 119, 8, 40, 260],
  ['ACC-KBD-WL1', 'Wireless Keyboard & Mouse Set', 'Accessories', 'goods', 'set', 21, 59, 8, 120, 700],
  ['ACC-LMP-LED', 'Halo LED Desk Lamp', 'Accessories', 'goods', 'pcs', 17, 45, 8, 120, 600],
  ['ACC-STD-LPT', 'Aluminium Laptop Stand', 'Accessories', 'goods', 'pcs', 14, 39, 8, 120, 700],
  ['RAW-FRM-STL', 'Steel Desk Frame Kit', 'Raw Materials', 'raw_material', 'kit', 135, 0, 0, 50, 160],
  ['RAW-TOP-140', 'Oak Veneer Desk Top 140cm', 'Raw Materials', 'raw_material', 'pcs', 78, 0, 0, 50, 160],
  ['RAW-MTR-DUO', 'Dual Lift Motor Unit', 'Raw Materials', 'raw_material', 'pcs', 64, 0, 0, 50, 160],
  ['RAW-HWP-001', 'Hardware & Cable Pack', 'Raw Materials', 'raw_material', 'pack', 9, 0, 0, 60, 300],
  ['SRV-INS-001', 'On-site Installation', 'Services', 'service', 'hour', 0, 65, 8, 0, 0],
  ['SRV-AMC-001', 'Annual Maintenance Contract', 'Services', 'service', 'year', 0, 480, 8, 0, 0],
];

const CUSTOMERS = [
  ['Horizon Fintech Ltd', 'London', 'United Kingdom'],
  ['Bluewave Logistics', 'Rotterdam', 'Netherlands'],
  ['Kandy Tea Exports (Pvt) Ltd', 'Kandy', 'Sri Lanka'],
  ['Nimbus Cloud Systems', 'Austin', 'United States'],
  ['Saffron Hospitality Group', 'Dubai', 'United Arab Emirates'],
  ['Atlas Engineering Partners', 'Singapore', 'Singapore'],
  ['Greenleaf Architects', 'Melbourne', 'Australia'],
  ['Pioneer Medical Centre', 'Colombo', 'Sri Lanka'],
  ['Orbit Media Studios', 'Toronto', 'Canada'],
  ['Crescent Law Chambers', 'Kuala Lumpur', 'Malaysia'],
  ['Summit Education Trust', 'Bengaluru', 'India'],
  ['Northstar Insurance', 'Berlin', 'Germany'],
  ['Coral Bay Resorts', 'Galle', 'Sri Lanka'],
  ['Vertex Software House', 'Dublin', 'Ireland'],
];

const SUPPLIERS = [
  ['Apex Furniture Manufacturing', 'Shenzhen', 'China'],
  ['Pixel Display Distribution', 'Taipei', 'Taiwan'],
  ['SteelCraft Components', 'Pune', 'India'],
  ['Timberline Panels', 'Ho Chi Minh City', 'Vietnam'],
  ['MotionDrive Actuators', 'Stuttgart', 'Germany'],
  ['Prime Office Accessories', 'Colombo', 'Sri Lanka'],
  ['Skyline Properties (Rent)', 'Colombo', 'Sri Lanka'],
  ['CityPower Utilities', 'Colombo', 'Sri Lanka'],
];

const DEPARTMENTS = ['Management', 'Sales', 'Operations', 'Finance', 'Production', 'Human Resources'];
const EMPLOYEES: [string, string, string, string, number][] = [
  ['Amara', 'Perera', 'Management', 'Managing Director', 4800],
  ['Daniel', 'Fernando', 'Sales', 'Head of Sales', 3200],
  ['Sofia', 'Martins', 'Sales', 'Account Executive', 1900],
  ['Ravi', 'Kumar', 'Sales', 'Account Executive', 1800],
  ['Emily', 'Clarke', 'Finance', 'Finance Manager', 2900],
  ['Nuwan', 'Jayasuriya', 'Finance', 'Accountant', 1700],
  ['Liam', 'Walsh', 'Operations', 'Operations Manager', 2700],
  ['Ishara', 'Silva', 'Operations', 'Warehouse Lead', 1450],
  ['Kasun', 'Bandara', 'Operations', 'Logistics Coordinator', 1250],
  ['Mei', 'Tanaka', 'Production', 'Production Supervisor', 2050],
  ['Tharindu', 'Wickramasinghe', 'Production', 'Assembly Technician', 1150],
  ['Chamari', 'Dissanayake', 'Production', 'Assembly Technician', 1150],
  ['Hannah', 'Becker', 'Human Resources', 'HR Manager', 2400],
  ['Omar', 'Haddad', 'Sales', 'Customer Success Specialist', 1550],
];

const USERS: [string, string, string][] = [
  ['Amara Perera', 'admin@example.com', 'admin'],
  ['Liam Walsh', 'manager@example.com', 'manager'],
  ['Emily Clarke', 'accountant@example.com', 'accountant'],
  ['Daniel Fernando', 'sales@example.com', 'sales'],
  ['Kasun Bandara', 'purchasing@example.com', 'purchasing'],
  ['Ishara Silva', 'warehouse@example.com', 'warehouse'],
  ['Hannah Becker', 'hr@example.com', 'hr'],
  ['Guest Auditor', 'viewer@example.com', 'viewer'],
];

type Api = <T = any>(method: string, path: string, body?: unknown) => Promise<T>;

function monthStart(d: Date) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}
const iso = (d: Date) => d.toISOString().slice(0, 10);

export async function seed({ log = true } = {}) {
  const say = (m: string) => log && console.log(m);
  const existing = await one<{ count: number }>('SELECT COUNT(*)::int AS count FROM users');
  if (existing && existing.count > 0) {
    say('Database already contains users — skipping seed. Use `npm run db:reset` to start over.');
    return;
  }

  // ---- Static setup (direct SQL) ------------------------------------------
  await query(`INSERT INTO company_settings (id, name, legal_name, tax_id, email, phone, address, currency, default_tax_rate)
    VALUES (1, 'Lumina Workspace Co.', 'Lumina Workspace Company (Pvt) Ltd', 'TIN-104-558-221', 'hello@example.com',
            '+94 11 234 5678', '42 Marine Drive, Colombo 03, Sri Lanka', 'USD', 8)`);
  for (const [key, prefix] of SEQUENCES) await query('INSERT INTO sequences (key, prefix) VALUES ($1,$2)', [key, prefix]);
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  for (const [name, email, role] of USERS) {
    await query('INSERT INTO users (name, email, role, password_hash) VALUES ($1,$2,$3,$4)', [name, email, role, hash]);
  }
  for (const [code, name, type, key] of ACCOUNTS) {
    await query('INSERT INTO accounts (code, name, type, system_key) VALUES ($1,$2,$3,$4)', [code, name, type, key]);
  }
  say('✔ Company, users, numbering and chart of accounts');

  // ---- Everything else through the real API ------------------------------
  const server = createApp({ logging: false }).listen(0);
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  const login = await fetch(`${base}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'admin@example.com', password: DEMO_PASSWORD }),
  }).then((r) => r.json());
  const api: Api = async (method, path, body) => {
    const r = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${login.token}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = r.status === 204 ? null : await r.json();
    if (!r.ok) throw new Error(`${method} ${path} → ${r.status}: ${JSON.stringify(data)}`);
    return data;
  };

  try {
    const now = new Date();
    const start = monthStart(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 12, 1)));
    const openingDay = iso(new Date(start.getTime() - 86400000));
    setClock(openingDay);

    const wh1 = await api('POST', '/warehouses', { code: 'CMB', name: 'Colombo Main Warehouse', address: 'Peliyagoda Industrial Zone', is_default: true });
    const wh2 = await api('POST', '/warehouses', { code: 'KDY', name: 'Kandy Distribution Hub', address: 'Katugastota Road, Kandy' });
    const cat: Record<string, number> = {};
    for (const c of CATEGORIES) cat[c] = (await api('POST', '/product-categories', { name: c })).id;
    const prod: Record<string, any> = {};
    for (const [sku, name, c, type, uom, cost, price, tax, reorder] of PRODUCTS) {
      prod[sku] = await api('POST', '/products', { sku, name, category_id: cat[c], type, uom, cost_price: cost, sale_price: price, tax_rate: tax, reorder_level: reorder });
    }
    const customers = [];
    for (const [i, [name, city, country]] of CUSTOMERS.entries()) {
      const slug = name.toLowerCase().replace(/[^a-z]+/g, '').slice(0, 12);
      customers.push(
        await api('POST', '/customers', {
          name, city, country, email: `accounts@${slug}.example`, phone: `+${int(1, 99)} ${int(100, 999)} ${int(1000000, 9999999)}`,
          payment_terms: [15, 30, 30, 45][i % 4], credit_limit: [10000, 25000, 50000][i % 3],
        }),
      );
    }
    const suppliers = [];
    for (const [name, city, country] of SUPPLIERS) {
      const slug = name.toLowerCase().replace(/[^a-z]+/g, '').slice(0, 12);
      suppliers.push(await api('POST', '/suppliers', { name, city, country, email: `sales@${slug}.example`, payment_terms: 30 }));
    }
    say('✔ Warehouses, products, customers, suppliers');

    const dept: Record<string, number> = {};
    for (const d of DEPARTMENTS) dept[d] = (await api('POST', '/departments', { name: d })).id;
    const employees = [];
    for (const [i, [first, last, d, title, salary]] of EMPLOYEES.entries()) {
      employees.push(
        await api('POST', '/employees', {
          first_name: first, last_name: last, department_id: dept[d], job_title: title, base_salary: salary,
          email: `${first.toLowerCase()}.${last.toLowerCase()}@example.com`, hire_date: iso(new Date(Date.UTC(2019 + (i % 6), i % 12, 1 + i))),
        }),
      );
    }
    for (const [d, idx] of [['Management', 0], ['Sales', 1], ['Finance', 4], ['Operations', 6], ['Production', 9], ['Human Resources', 12]] as const) {
      await api('PUT', `/departments/${dept[d]}`, { manager_id: employees[idx].id });
    }
    say('✔ Departments and employees');

    // Opening balances: capital in the bank and opening stock
    await api('POST', '/journal-entries', {
      entry_date: openingDay, memo: 'Opening capital',
      lines: [{ account_id: await accountId('bank'), debit: 250000 }, { account_id: await accountId('owner_equity'), credit: 250000 }],
    });
    let openingValue = 0;
    for (const [sku, , , type, , cost, , , , qty] of PRODUCTS) {
      if (type === 'service' || !qty) continue;
      const split = Math.round(qty * 0.8);
      await api('POST', '/stock-movements', { product_id: prod[sku].id, warehouse_id: wh1.id, type: 'opening', quantity: split, unit_cost: cost, reference: 'Opening stock' });
      await api('POST', '/stock-movements', { product_id: prod[sku].id, warehouse_id: wh2.id, type: 'opening', quantity: qty - split, unit_cost: cost, reference: 'Opening stock' });
      openingValue += qty * cost;
    }
    await api('POST', '/journal-entries', {
      entry_date: openingDay, memo: 'Opening inventory valuation',
      lines: [{ account_id: await accountId('inventory'), debit: openingValue }, { account_id: await accountId('owner_equity'), credit: openingValue }],
    });

    const bom = await api('POST', '/boms', {
      name: 'Motion Standing Desk 140cm — standard build', product_id: prod['FUR-DSK-140'].id, output_qty: 1,
      components: [
        { component_id: prod['RAW-FRM-STL'].id, quantity: 1 },
        { component_id: prod['RAW-TOP-140'].id, quantity: 1 },
        { component_id: prod['RAW-MTR-DUO'].id, quantity: 1 },
        { component_id: prod['RAW-HWP-001'].id, quantity: 1 },
      ],
    });
    say('✔ Opening balances and bill of materials');

    // ---- Replay 12 months + current month --------------------------------
    const sellable = PRODUCTS.filter((p) => p[3] !== 'raw_material').map((p) => p[0]);
    const todayIso = iso(now);
    for (let m = 0; m <= 12; m++) {
      const ms = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + m, 1));
      const monthEnd = new Date(Date.UTC(ms.getUTCFullYear(), ms.getUTCMonth() + 1, 0));
      const lastDay = m === 12 ? Math.max(1, now.getUTCDate() - 1) : monthEnd.getUTCDate();
      const day = (d: number) => iso(new Date(Date.UTC(ms.getUTCFullYear(), ms.getUTCMonth(), Math.min(d, lastDay))));
      const age = 12 - m; // months before current

      // Production: build desks at the start of the month
      setClock(day(2));
      const wo = await api('POST', '/work-orders', { bom_id: bom.id, warehouse_id: wh1.id, quantity: int(30, 45), planned_start: day(2), planned_end: day(4) });
      await api('POST', `/work-orders/${wo.id}/start`);
      try {
        await api('POST', `/work-orders/${wo.id}/complete`);
      } catch {
        /* short of components this month — leave in progress */
      }

      // Replenish stock below reorder levels (twice a month)
      for (const buyDay of [3, 16]) {
      setClock(day(buyDay));
      const levels = (await api('GET', '/stock-levels')).data as any[];
      const toBuy = levels.filter((l) => l.on_hand < l.reorder_level * 2);
      const groups: Record<string, any[]> = {
        Furniture: [], Electronics: [], Accessories: [], 'Raw Materials': [],
      };
      for (const l of toBuy) if (groups[l.category] && l.sku !== 'FUR-DSK-140') groups[l.category].push(l);
      const supplierFor: Record<string, any> = { Furniture: suppliers[0], Electronics: suppliers[1], Accessories: suppliers[5], 'Raw Materials': suppliers[2] };
      for (const [g, items] of Object.entries(groups)) {
        if (!items.length) continue;
        const po = await api('POST', '/purchase-orders', {
          supplier_id: supplierFor[g].id, warehouse_id: wh1.id, order_date: day(buyDay), expected_date: day(buyDay + 5),
          lines: items.map((l) => ({ product_id: l.product_id, quantity: Math.ceil(l.reorder_level * 4 - Math.max(0, l.on_hand)), unit_price: l.cost_price || 50, tax_rate: 8 })),
        });
        await api('POST', `/purchase-orders/${po.id}/order`);
        if (m === 12 && rnd() < 0.5) continue; // some current-month POs still open
        setClock(day(buyDay + 3));
        await api('POST', `/purchase-orders/${po.id}/receive`);
        const bill = await api('POST', `/purchase-orders/${po.id}/bill`);
        await api('POST', `/bills/${bill.id}/issue`);
        if (age >= 1) {
          setClock(day(buyDay + 12));
          await api('POST', `/bills/${bill.id}/pay`, { amount: bill.total, method: 'bank_transfer', payment_date: day(buyDay + 12) });
        }
        setClock(day(buyDay));
      }
      }

      // Monthly overheads (rent + utilities)
      for (const [sup, desc, amount] of [[suppliers[6], 'Office & warehouse rent', 6500], [suppliers[7], 'Electricity & water', int(780, 1150)]] as const) {
        setClock(day(1));
        const b = await api('POST', '/bills', { supplier_id: sup.id, issue_date: day(1), lines: [{ description: `${desc} — ${day(1).slice(0, 7)}`, quantity: 1, unit_price: amount }] });
        await api('POST', `/bills/${b.id}/issue`);
        if (age >= 1 || rnd() < 0.5) await api('POST', `/bills/${b.id}/pay`, { amount: b.total, method: 'bank_transfer', payment_date: day(5) });
      }

      // Sales: growing volume with a year-end bump
      const seasonal = [1, 0.9, 1.05, 1.1, 1, 0.95, 1, 1.05, 1.1, 1.15, 1.25, 1.35][ms.getUTCMonth()];
      const orders = Math.round((14 + m * 1.3) * seasonal);
      for (let k = 0; k < orders; k++) {
        const d = int(3, Math.max(3, lastDay));
        setClock(day(d));
        const cust = pick(customers);
        const nLines = int(1, 4);
        const used = new Set<string>();
        const lines = [];
        for (let j = 0; j < nLines; j++) {
          const sku = pick(sellable);
          if (used.has(sku)) continue;
          used.add(sku);
          const p = prod[sku];
          const qty = sku === 'SRV-AMC-001' ? int(1, 3) : p.type === 'service' ? int(4, 24) : sku.startsWith('ACC') ? int(10, 50) : sku.startsWith('ELE') ? int(3, 20) : sku === 'FUR-TBL-240' ? int(1, 3) : int(2, 12);
          lines.push({ product_id: p.id, quantity: qty, unit_price: p.sale_price, discount_pct: rnd() < 0.25 ? pick([5, 10]) : 0, tax_rate: 8 });
        }
        const so = await api('POST', '/sales-orders', { customer_id: cust.id, warehouse_id: rnd() < 0.8 ? wh1.id : wh2.id, order_date: day(d), lines });
        if (m === 12 && rnd() < 0.2) continue; // leave some drafts
        await api('POST', `/sales-orders/${so.id}/confirm`);
        if (m === 12 && rnd() < 0.3) continue; // open confirmed orders
        try {
          await api('POST', `/sales-orders/${so.id}/deliver`);
        } catch {
          continue; // insufficient stock — stays confirmed (back-order)
        }
        const inv = await api('POST', `/sales-orders/${so.id}/invoice`);
        await api('POST', `/invoices/${inv.id}/issue`);
        // Collections: older invoices are paid, recent ones partially / not yet
        const payDate = addDays(day(d), int(10, 40));
        const roll = rnd();
        if (payDate < todayIso && (age >= 2 ? roll < 0.97 : age === 1 ? roll < 0.6 : roll < 0.15)) {
          setClock(payDate);
          const partial = rnd() < 0.12;
          await api('POST', `/invoices/${inv.id}/pay`, {
            amount: partial ? Math.round(inv.total * 0.5 * 100) / 100 : inv.total,
            method: pick(['bank_transfer', 'bank_transfer', 'card', 'cheque', 'online']),
            payment_date: payDate,
          });
        }
      }

      // Payroll for completed months
      if (m < 12) {
        setClock(iso(monthEnd));
        const run = await api('POST', '/payroll-runs', { period_start: iso(ms), period_end: iso(monthEnd) });
        await api('POST', `/payroll-runs/${run.id}/approve`);
        await api('POST', `/payroll-runs/${run.id}/pay`);
      }
      say(`✔ Replayed ${iso(ms).slice(0, 7)} (${orders} sales orders)`);
    }

    // ---- Current-state data: CRM, projects, HR requests, planned production -----
    setClock(null);
    const t = todayIso;
    const owners = (await api('GET', '/users?pageSize=50')).data.filter((u: any) => ['sales', 'manager', 'admin'].includes(u.role));
    const dealSeeds: [string, string, string, string, number, string][] = [
      ['Head-office fit-out (120 seats)', 'Meridian Capital', 'Priya Nair', 'negotiation', 74500, 'referral'],
      ['Standing desks rollout — phase 2', 'Nimbus Cloud Systems', 'Jake Morrison', 'proposal', 38200, 'website'],
      ['Hotel business centre refresh', 'Saffron Hospitality Group', 'Layla Hassan', 'qualified', 21800, 'event'],
      ['Clinic waiting-area furniture', 'Pioneer Medical Centre', 'Dr. Ruwan Abeysekera', 'proposal', 16400, 'cold_call'],
      ['Campus library workstations', 'Summit Education Trust', 'Anita Rao', 'new', 52000, 'campaign'],
      ['Monitor upgrade — 80 units', 'Vertex Software House', 'Ciaran Byrne', 'negotiation', 30300, 'partner'],
      ['Co-working space launch', 'Hive Spaces', 'Marco Rossi', 'new', 64000, 'website'],
      ['Annual maintenance renewal', 'Northstar Insurance', 'Lena Vogel', 'won', 9600, 'referral'],
      ['Boardroom upgrade', 'Crescent Law Chambers', 'Farah Aziz', 'qualified', 12900, 'event'],
      ['Remote-work kits (200)', 'Bluewave Logistics', 'Sanne de Vries', 'proposal', 41000, 'campaign'],
      ['Design studio furniture', 'Greenleaf Architects', 'Olivia Chen', 'lost', 18700, 'website'],
      ['Call-centre headsets', 'Orbit Media Studios', 'Ethan Brooks', 'qualified', 8900, 'cold_call'],
    ];
    for (const [i, [title, company, contact, stage, value, source]] of dealSeeds.entries()) {
      const linked = customers.find((c: any) => c.name === company);
      const deal = await api('POST', '/deals', {
        title, company_name: company, contact_name: contact, stage, value, source,
        email: `${contact.split(' ').pop()!.toLowerCase().replace(/[^a-z]/g, '')}@example.com`,
        customer_id: linked?.id ?? null, owner_id: owners[i % owners.length].id, expected_close: addDays(t, int(-10, 75)),
      });
      if (!['won', 'lost'].includes(stage)) {
        await api('POST', '/activities', { subject: pick(['Follow-up call', 'Send revised quote', 'Site visit', 'Demo meeting', 'Contract review']), type: pick(['call', 'email', 'meeting', 'task']), deal_id: deal.id, due_date: addDays(t, int(-2, 10)), owner_id: owners[i % owners.length].id });
      }
    }

    const projectSeeds: [string, string, string, number, number][] = [
      ['Horizon Fintech HQ fit-out', 'Horizon Fintech Ltd', 'active', 86000, 1],
      ['Coral Bay Resorts — guest business lounges', 'Coral Bay Resorts', 'active', 42000, 6],
      ['Kandy Tea Exports office relocation', 'Kandy Tea Exports (Pvt) Ltd', 'planning', 23500, 6],
      ['Atlas Engineering ergonomic programme', 'Atlas Engineering Partners', 'completed', 31000, 1],
    ];
    const taskTitles = ['Site survey & measurements', 'Space plan & 3D layout', 'Client sign-off', 'Procurement of furniture', 'Delivery scheduling', 'Installation — floor 1', 'Installation — floor 2', 'Cable management', 'Snag list & handover', 'Post-install training'];
    for (const [name, custName, status, budget, mgr] of projectSeeds) {
      const p = await api('POST', '/projects', {
        name, customer_id: customers.find((c: any) => c.name === custName)!.id, manager_id: employees[mgr].id, status, budget,
        start_date: addDays(t, status === 'completed' ? -120 : status === 'planning' ? 14 : -40), end_date: addDays(t, status === 'completed' ? -20 : 60),
        description: `Turn-key workspace delivery for ${custName}.`,
      });
      for (const [i, title] of taskTitles.entries()) {
        const done = status === 'completed' || (status === 'active' && i < int(3, 6));
        const tstatus = done ? 'done' : status === 'planning' ? 'todo' : pick(['todo', 'in_progress', 'in_progress', 'review']);
        const est = int(4, 24);
        await api('POST', '/tasks', {
          project_id: p.id, title, assignee_id: pick(employees).id, status: tstatus, priority: pick(['low', 'medium', 'medium', 'high', 'urgent']),
          due_date: addDays(t, (i - 4) * 6), estimated_hours: est, logged_hours: done ? est + int(-2, 4) : tstatus === 'todo' ? 0 : int(1, est),
        });
      }
    }

    const leaveSeeds: [number, string, number, number, string][] = [
      [2, 'annual', 9, 13, 'pending'], [8, 'sick', -3, -2, 'approved'], [11, 'casual', 5, 5, 'pending'],
      [5, 'annual', 20, 27, 'pending'], [3, 'annual', -30, -26, 'approved'], [13, 'casual', -12, -12, 'rejected'],
    ];
    for (const [emp, type, from, to, status] of leaveSeeds) {
      const lr = await api('POST', '/leave-requests', { employee_id: employees[emp].id, leave_type: type, start_date: addDays(t, from), end_date: addDays(t, to), reason: type === 'sick' ? 'Medical certificate provided' : 'Personal time off' });
      if (status !== 'pending') await api('POST', `/leave-requests/${lr.id}/${status === 'approved' ? 'approve' : 'reject'}`);
    }
    await api('POST', '/work-orders', { bom_id: bom.id, warehouse_id: wh1.id, quantity: 25, planned_start: addDays(t, 3), planned_end: addDays(t, 6), notes: 'Build for Horizon Fintech HQ project' });
    await api('POST', '/stock-transfers', { product_id: prod['ELE-MON-27K'].id, from_warehouse_id: wh1.id, to_warehouse_id: wh2.id, quantity: 10, note: 'Rebalance Kandy hub' });
    say('✔ CRM pipeline, projects, leave requests and planned production');
  } finally {
    setClock(null);
    await new Promise((r) => server.close(r));
  }
  say(`\nDemo ready. Sign in with admin@example.com / ${DEMO_PASSWORD}`);
}

async function accountId(key: string) {
  return (await one<{ id: number }>('SELECT id FROM accounts WHERE system_key = $1', [key]))!.id;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  migrate({ log: false })
    .then(() => seed())
    .then(() => pool.end())
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
