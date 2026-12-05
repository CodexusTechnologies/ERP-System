<p align="center">
  <img src="assets/brand/codexus-erp-banner.png" alt="Codexus ERP by Codexus Technologies" width="100%" />
</p>

<p align="center">
  <b>Codexus ERP</b> is a modern, all-in-one Enterprise Resource Planning platform by <b>Codexus Technologies</b>.<br/>
  One system for money, stock, sales, purchasing, production, people and projects, with every module connected.
</p>

<p align="center">
  <a href="#-quick-start"><img alt="Quick start" src="https://img.shields.io/badge/run%20it-in%20one%20command-020181?style=for-the-badge" /></a>
  <img alt="Modules" src="https://img.shields.io/badge/modules-9-00b8c4?style=for-the-badge" />
  <img alt="Stack" src="https://img.shields.io/badge/stack-TypeScript%20%C2%B7%20React%20%C2%B7%20PostgreSQL-05064a?style=for-the-badge" />
</p>

<p align="center">
  <a href="#-why-codexus-erp">Why Codexus ERP</a> ·
  <a href="#-modules">Modules</a> ·
  <a href="#-screenshots">Screenshots</a> ·
  <a href="#-quick-start">Quick start</a> ·
  <a href="#-architecture">Architecture</a> ·
  <a href="docs/USER_GUIDE.md">User guide</a> ·
  <a href="docs/API.md">API</a> ·
  <a href="docs/ROADMAP.md">Roadmap</a>
</p>

---

<p align="center">
  <img src="docs/screenshots/02-dashboard.png" alt="Codexus ERP executive dashboard" width="100%" />
</p>

## 🌍 Our vision

Our goal at Codexus Technologies is to build **the world's leading ERP**: a system that a five-person trading company can set up in an afternoon and that a multi-site manufacturer can rely on every day. Codexus ERP is the foundation for that goal. Its core business processes are already built and connected, it runs on a clean, open technology stack, and it is designed to grow with every customer we serve.

## 💡 Why Codexus ERP

Many growing businesses run on a patchwork of spreadsheets, a separate accounting package, an inventory tool and a CRM, none of which agree with each other. Codexus ERP replaces that patchwork with **one source of truth**.

| | What it means for your business |
|---|---|
| 🔗 **Truly connected** | Delivering a sales order reduces stock **and** posts cost of goods sold. Issuing an invoice posts revenue, tax and receivables. Paying it updates the bank. Nobody re-types anything. |
| 📒 **Accounting you can trust** | A real double-entry general ledger. Every automatic and manual posting is validated as balanced. The balance sheet always balances, and the test suite checks that on every build. |
| ⚡ **Live numbers, not month-end surprises** | The dashboard, P&L, balance sheet, trial balance, aging and inventory valuation are calculated live from the ledger. |
| 🔐 **Secure by design** | Eight built-in roles with module-level permissions, hashed passwords, signed session tokens, login throttling and a full **audit trail** of who changed what and when. |
| 🧭 **Easy to learn** | A clean, consistent interface: every list has search, filters, sorting, pagination and CSV export, and every document shows where it is in its workflow. |
| 🧩 **Built to extend** | Most screens are generated from one entity registry, so adding a field or a whole new module is mostly configuration. A documented REST API is included. |
| 🏢 **You own your data** | Self-host on your own server or cloud with Docker, on PostgreSQL, the world's most trusted open-source database. No lock-in. |
| 💸 **Low cost of ownership** | Modern TypeScript stack, a single database and one-command deployment. Runs comfortably on a small cloud server. |

## 🧱 Modules

| Module | Highlights |
|---|---|
| **📊 Executive dashboard** | Revenue YTD and MTD, cash, receivables (with overdue), payables, 12-month revenue vs purchases trend, pipeline, top customers and products, low-stock alerts, HR and project stats, recent activity. Adapts to each user's role. |
| **🤝 CRM** | Drag-and-drop **sales pipeline board** (New → Qualified → Proposal → Negotiation → Won/Lost), deal values and win probabilities, weighted forecast, activities (calls, emails, meetings, tasks). |
| **🛒 Sales** | Customers with credit limits, payment terms and live balances. Sales orders flow **Draft → Confirmed → Delivered → Invoiced** with automatic stock checks. |
| **🚚 Purchasing** | Suppliers with balances owed. Purchase orders flow **Draft → Ordered → Received → Billed**. Receiving updates stock and the product's latest cost. |
| **📦 Inventory** | Products (goods, raw materials, services), categories, multi-warehouse stock, an immutable **stock ledger**, adjustments, inter-warehouse transfers, reorder levels and live valuation. |
| **🏭 Manufacturing** | Bills of materials with automatic material costing, work orders with a **material availability check**. Completing a work order consumes components and produces finished goods at calculated cost. |
| **🏦 Finance & Accounting** | Chart of accounts with live balances, customer invoices and supplier bills (issue, part-pay, void with automatic reversal), payments and receipts, manual journal entries with balance validation, and a general ledger per account. |
| **👥 Human Resources** | Employees, departments and headcount, leave requests with approval workflow, and **payroll runs** that generate payslips (contributions and tax) for every active employee and post salaries to the ledger. |
| **📁 Projects** | Projects with budgets, managers and progress tracking, plus a **Kanban task board** (To do → In progress → Review → Done) with priorities, assignees and estimated vs logged hours. |
| **📈 Reports** | Profit & Loss, Balance Sheet, Trial Balance, Receivables Aging, Payables Aging, Sales Analysis (by month and category) and Inventory Valuation. Every report can be printed or saved as PDF. |
| **⚙️ Administration** | Users and roles, company profile (currency, tax defaults, fiscal year), and a searchable **audit log**. |
| **🔎 Global search** | One search box across customers, suppliers, products, orders, invoices, bills, deals, employees and projects. |

### How the modules work together

```mermaid
flowchart LR
  CRM[CRM deal won] --> SO[Sales order]
  SO -->|deliver| STK[(Stock ledger)]
  SO -->|deliver: COGS| GL[(General ledger)]
  SO -->|invoice| INV[Customer invoice]
  INV -->|issue: AR, revenue, tax| GL
  INV -->|receipt| PAY[Payment] --> GL
  PO[Purchase order] -->|receive| STK
  PO -->|bill| BILL[Supplier bill] -->|issue: inventory, AP| GL
  BILL -->|payment| PAY
  BOM[Bill of materials] --> WO[Work order] -->|consume and produce| STK
  EMP[Employees] --> PR[Payroll run] -->|pay: salaries| GL
  GL --> REP[P&L · Balance sheet · Trial balance · Aging]
  STK --> VAL[Inventory valuation]
```

## 🖼️ Screenshots

All screenshots are from the running application with the built-in demo company, *Lumina Workspace Co.*, which ships with 12 months of realistic history.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/01-login.png" alt="Sign-in page" /><br/><sub><b>Branded sign-in</b> with one-click demo roles</sub></td>
    <td width="50%"><img src="docs/screenshots/03-crm-pipeline.png" alt="CRM pipeline" /><br/><sub><b>CRM pipeline</b>: drag deals between stages, with live weighted forecast</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/04-sales-order-editor.png" alt="Sales order editor" /><br/><sub><b>Sales order editor</b>: product lookup, discounts, tax and live totals</sub></td>
    <td><img src="docs/screenshots/05-sales-order-delivered.png" alt="Delivered sales order" /><br/><sub><b>Workflow tracker</b>: Draft → Confirmed → Delivered → Invoiced</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/06-invoice.png" alt="Customer invoice" /><br/><sub><b>Customer invoice</b>: partial payments, overdue flag, linked order and receipts</sub></td>
    <td><img src="docs/screenshots/07-stock-levels.png" alt="Stock levels" /><br/><sub><b>Stock levels</b>: quantity, valuation and reorder alerts per warehouse</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/09-bill-of-materials.png" alt="Bill of materials" /><br/><sub><b>Bill of materials</b> with automatic material costing</sub></td>
    <td><img src="docs/screenshots/10-work-orders.png" alt="Work orders" /><br/><sub><b>Work orders</b>: plan, start and complete production runs</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/11-payroll.png" alt="Payroll run" /><br/><sub><b>Payroll</b>: payslips for every employee, posted to the ledger</sub></td>
    <td><img src="docs/screenshots/12-project-board.png" alt="Project board" /><br/><sub><b>Project Kanban board</b> with budget, progress and hours</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/13-profit-and-loss.png" alt="Profit and loss" /><br/><sub><b>Profit & Loss</b> for any period</sub></td>
    <td><img src="docs/screenshots/14-balance-sheet.png" alt="Balance sheet" /><br/><sub><b>Balance sheet</b> with built-in balance check</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/15-receivables-aging.png" alt="Receivables aging" /><br/><sub><b>Receivables aging</b> to chase overdue money</sub></td>
    <td><img src="docs/screenshots/16-sales-analysis.png" alt="Sales analysis" /><br/><sub><b>Sales analysis</b> by month and product category</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/17-chart-of-accounts.png" alt="Chart of accounts" /><br/><sub><b>Chart of accounts</b> with live balances</sub></td>
    <td><img src="docs/screenshots/19-customer-drawer.png" alt="Customer form" /><br/><sub><b>Quick-edit drawers</b> on every list</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/08-products.png" alt="Products" /><br/><sub><b>Products</b>: goods, raw materials and services with stock on hand</sub></td>
    <td><img src="docs/screenshots/18-employees.png" alt="Employees" /><br/><sub><b>Employees</b> and departments</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/20-global-search.png" alt="Global search" /><br/><sub><b>Global search</b> across every module</sub></td>
    <td><img src="docs/screenshots/21-audit-log.png" alt="Audit log" /><br/><sub><b>Audit log</b>: who did what, and when</sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/22-mobile-dashboard.png" alt="Mobile dashboard" width="260" /><br/>
  <sub><b>Responsive</b>: works on phones and tablets</sub>
</p>

## 🚀 Quick start

### Option A: Docker (recommended)

```bash
git clone https://github.com/CodexusTechnologies/ERP-System.git
cd ERP-System
docker compose up -d --build
```

Open **http://localhost:8080**. On first start the demo company is loaded automatically (set `SEED_DEMO=false` to start empty).

### Option B: Local development

Requirements: **Node.js 20+** and **PostgreSQL 14+**.

```bash
npm install
createdb codexus_erp                       # or create it with your favourite tool
cp apps/api/.env.example apps/api/.env     # adjust DATABASE_URL if needed
npm run db:reset                           # create tables and load the demo company
npm run dev                                # API on :4000, web app on :5173
```

Open **http://localhost:5173**.

### Demo accounts

Every demo user has the password **`Demo@12345`**. Each role sees a different set of modules.

| Role | Email | Can manage |
|---|---|---|
| Administrator | `admin@example.com` | Everything, including users, settings and the audit log |
| Manager | `manager@example.com` | All business modules |
| Accountant | `accountant@example.com` | Finance and accounting (reads other modules) |
| Sales | `sales@example.com` | CRM and sales |
| Purchasing | `purchasing@example.com` | Purchasing and inventory |
| Warehouse | `warehouse@example.com` | Inventory and manufacturing |
| HR | `hr@example.com` | Employees, leave and payroll |
| Viewer | `viewer@example.com` | Read-only access to operations and finance |

> ⚠️ Before going live, run with `SEED_DEMO=false`, create your own administrator, and set a strong `JWT_SECRET` (32+ characters). See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## 🏗️ Architecture

```
ERP-System/
├── apps/
│   ├── api/                     # REST API: Node.js, Express, TypeScript, PostgreSQL
│   │   ├── src/
│   │   │   ├── core/            # auth, RBAC, CRUD engine, document engine, errors, utilities
│   │   │   ├── db/              # connection pool, SQL migrations, migration runner, demo seeder
│   │   │   └── modules/         # one folder per business module
│   │   │       ├── crm/  sales/  purchasing/  inventory/  manufacturing/
│   │   │       ├── finance/     # chart of accounts, invoices, bills, payments, ledger posting
│   │   │       ├── hr/  projects/  reports/  admin/  auth/
│   │   │       └── registry.ts  # every entity, used to generate APIs and UI
│   │   └── test/                # integration tests against a real PostgreSQL database
│   └── web/                     # Web app: React 19, Vite, Tailwind CSS, TanStack Query, Recharts
│       └── src/
│           ├── components/      # layout, data table, metadata-driven forms, UI kit
│           ├── pages/           # dashboard, documents, pipeline, stock, payroll, reports…
│           └── lib/             # API client, session and permissions, formatting, navigation
├── assets/brand/                # Codexus logos, icon and banner
├── docs/                        # user guide, API reference, architecture, deployment, roadmap
├── docker-compose.yml           # PostgreSQL, API and web in one command
└── .github/workflows/ci.yml     # typecheck, tests and build on every push
```

**Key design decisions**

- **Metadata-driven core.** Each business entity is described once (fields, types, references, validation, permissions). The API generates validated list, search, filter, sort, create, update and delete endpoints from it, and the web app generates matching tables and forms from `/api/meta`.
- **Shared document engine.** Sales orders, purchase orders, invoices and bills share one implementation for lines, discounts, tax, totals, numbering and status transitions, so behaviour is consistent everywhere.
- **Ledger-first accounting.** Business actions call one posting service that rejects unbalanced entries. Reports read only from the ledger, so they always reconcile.
- **Transactional integrity.** Every action (for example *deliver*: check stock, move stock, post COGS, change status) runs in a single database transaction with row locks.
- **Real demo data.** The seeder replays a year of business **through the HTTP API itself**, so the demo exercises exactly the same code customers use.

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## 🧪 Quality

```bash
npm test          # API integration tests (needs PostgreSQL; set TEST_DATABASE_URL)
npm run typecheck # strict TypeScript across API and web
npm run build     # production build of both apps
```

The test suite covers authentication, role permissions, password-hash protection, validation, the full order-to-cash cycle, stock shortages, unbalanced journals, P&L and balance-sheet consistency, manufacturing, leave approvals, payroll overlap protection and role-aware dashboards. GitHub Actions runs it on every push.

## 🔌 API

Everything in the UI is available through a JSON REST API with bearer-token authentication, ready for integrations, mobile apps or BI tools. See **[docs/API.md](docs/API.md)**.

```bash
TOKEN=$(curl -s localhost:4000/api/auth/login -H 'content-type: application/json' \
  -d '{"email":"admin@example.com","password":"Demo@12345"}' | jq -r .token)
curl -s "localhost:4000/api/invoices?status=issued&sort=due_date&order=asc" -H "authorization: Bearer $TOKEN"
```

## 🗺️ Roadmap

Planned next: multi-company and multi-currency, quotations and credit notes, bank reconciliation, emailing PDF invoices, configurable approval workflows, POS, an e-commerce connector, country payroll packs, a customer portal, a mobile app and AI-assisted forecasting. See **[docs/ROADMAP.md](docs/ROADMAP.md)**.

## 📚 Documentation

| Document | For |
|---|---|
| [User guide](docs/USER_GUIDE.md) | Business users: how to do everyday tasks in each module |
| [API reference](docs/API.md) | Developers and integrators |
| [Architecture](docs/ARCHITECTURE.md) | Engineers extending the platform |
| [Deployment](docs/DEPLOYMENT.md) | IT teams running Codexus ERP in production |
| [Security](SECURITY.md) | Security model and how to report issues |
| [Contributing](CONTRIBUTING.md) | Coding standards and how to add a module |

## 📨 Contact

**Codexus Technologies**: for licensing, implementation, customisation and support, contact the Codexus Technologies team.

## 📄 License

Released under the [MIT License](LICENSE). © 2026 Codexus Technologies.
