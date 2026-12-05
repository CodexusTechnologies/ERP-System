<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/brand/codexus-logo-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/brand/codexus-logo-light.png">
  <img alt="Codexus Technologies" src="docs/assets/brand/codexus-logo-light.png" width="420">
</picture>

# Codexus ERP

### One intelligent platform to run your entire business.

**Finance · Sales & CRM · Inventory · Procurement · Manufacturing · Projects · HR & Payroll · AI Insights**

[![Status](https://img.shields.io/badge/status-in%20active%20development-01FFFF?style=for-the-badge&labelColor=020181)](#-roadmap)
[![License](https://img.shields.io/badge/license-MIT-01FFFF?style=for-the-badge&labelColor=020181)](LICENSE)
[![Deployment](https://img.shields.io/badge/deploy-cloud%20%7C%20on--premise-01FFFF?style=for-the-badge&labelColor=020181)](#-deployment-options)

[Vision](#-our-vision) •
[Why Codexus ERP](#-why-codexus-erp) •
[Screenshots](#-product-tour) •
[Modules](#-modules) •
[AI Copilot](#-ai-copilot) •
[Security](#-security--trust) •
[Editions](#-editions) •
[Roadmap](#-roadmap) •
[FAQ](#-faq)

</div>

<br>

<p align="center">
  <img src="docs/assets/brand/codexus-erp-banner.png" alt="Codexus ERP — one platform to run your entire business" width="100%">
</p>

> [!NOTE]
> **Codexus ERP is in active development.** The screens in this README are **design concepts** that show the product we are building; all names and figures in them are **sample data**. Each feature below is marked with its current status, and the [Roadmap](#-roadmap) shows what ships when.

---

## 🌍 Our Vision

**Our goal at Codexus Technologies is to build the world's number one ERP system** — the platform businesses of every size choose first, because it is the easiest to adopt, the fastest to deliver value and the smartest at helping people make decisions.

For decades, ERP has meant long implementations, expensive consultants, rigid screens and data that is out of date by the time anyone sees it. We believe the next generation of ERP should feel like a modern app:

| Traditional ERP | Codexus ERP |
| --- | --- |
| 12–24 month implementations | Guided setup measured in **weeks**, with industry templates |
| Separate tools for finance, sales, stock and HR | **One platform, one database, one login** |
| Reports built at month-end | **Real-time dashboards** and an AI Copilot that flags issues as they happen |
| Desktop-only, training-heavy screens | **Clean, consistent web and mobile UI** people learn in hours |
| Customisation means custom code | **Low-code workflows, fields and forms** |
| Per-module price surprises | **Simple, transparent editions** |
| Built for one country | **Multi-company, multi-currency, multi-language** from day one |

---

## 💡 Why Codexus ERP

<table>
<tr>
<td width="33%" valign="top">

### ⚡ Live in weeks, not years
Ready-made templates for retail, distribution, manufacturing and services, guided data import from spreadsheets and legacy systems, and sensible defaults so you can go live fast.

</td>
<td width="33%" valign="top">

### 🔗 Everything connected
A sale updates stock, triggers procurement, posts to the ledger and shows on the dashboard — instantly. No re-keying, no reconciling between systems.

</td>
<td width="33%" valign="top">

### 🤖 AI built in, not bolted on
The **AI Copilot** forecasts demand, chases overdue invoices, spots cost savings and answers questions about your business in plain language.

</td>
</tr>
<tr>
<td valign="top">

### 🌐 Built for global business
Run many companies, branches and warehouses across countries with multi-currency accounting, local tax rules and consolidated reporting.

</td>
<td valign="top">

### 🧩 Adapts to you
Custom fields, approval workflows, role-based dashboards and an open REST API let the system fit your processes — not the other way round.

</td>
<td valign="top">

### 🔒 Secure by design
Role-based access control, full audit trails, encryption in transit and at rest, and single sign-on. Your data stays yours.

</td>
</tr>
</table>

### The business case

What a unified, real-time ERP is designed to deliver for a growing company:

- **Faster month-end close** — automatic postings and bank reconciliation remove most manual matching.
- **Lower inventory cost** — reorder points and AI demand forecasts reduce both stock-outs and overstock.
- **Better cash flow** — automated invoice reminders and real-time receivables tracking shorten collection time.
- **Less admin** — payroll, attendance and leave run from one place, with statutory deductions calculated automatically.
- **Decisions on live data** — leaders see today's numbers, not last month's.

---

## 🖥️ Product Tour

> Design concepts of the Codexus ERP interface. All company names, people and figures are fictional sample data.

### Executive Dashboard
Your whole business on one screen: revenue, margin, orders and cash, with AI Copilot insights you can act on in one click.

<p align="center"><img src="docs/assets/screenshots/01-executive-dashboard.png" alt="Codexus ERP executive dashboard" width="100%"></p>

### Finance & Accounting
Multi-entity, multi-currency invoicing with automatic tax, receivables and payables tracking, cash-flow views and automated bank reconciliation.

<p align="center"><img src="docs/assets/screenshots/02-finance-accounting.png" alt="Codexus ERP finance and accounting" width="100%"></p>

### Inventory & Warehouses
Real-time stock across every warehouse, reorder alerts, utilisation tracking and barcode/RFID-ready mobile operations.

<p align="center"><img src="docs/assets/screenshots/03-inventory-warehouse.png" alt="Codexus ERP inventory and warehouses" width="100%"></p>

### People, HR & Payroll
Employee directory, multi-country payroll runs with statutory deductions, recruitment funnel and leave approvals.

<p align="center"><img src="docs/assets/screenshots/04-hr-payroll.png" alt="Codexus ERP HR and payroll" width="100%"></p>

### Sales Pipeline & CRM
A drag-and-drop pipeline from lead to won deal, with win-rate, deal-cycle and quota tracking built in.

<p align="center"><img src="docs/assets/screenshots/05-sales-crm.png" alt="Codexus ERP sales pipeline and CRM" width="100%"></p>

---

## 🧱 Modules

Codexus ERP is modular: start with what you need today and switch on more modules as you grow. Every module shares the same data, users, permissions and design.

```mermaid
flowchart LR
    subgraph Front["Customer-facing"]
        CRM["Sales & CRM"]
        POS["Point of Sale"]
        ECOM["E-commerce connector"]
    end
    subgraph Ops["Operations"]
        INV["Inventory & Warehouses"]
        PRC["Procurement"]
        MFG["Manufacturing"]
        PRJ["Projects & Services"]
    end
    subgraph Back["Back office"]
        FIN["Finance & Accounting"]
        HR["HR & Payroll"]
    end
    CORE[("Codexus Core<br/>single database · users · permissions · workflows · audit")]
    AI["AI Copilot & BI"]
    CRM --> INV --> FIN
    POS --> INV
    ECOM --> CRM
    PRC --> INV
    MFG --> INV
    PRJ --> FIN
    HR --> FIN
    Front --- CORE
    Ops --- CORE
    Back --- CORE
    CORE --> AI
```

<details open>
<summary><b>💰 Finance & Accounting</b></summary>

| Feature | Description |
| --- | --- |
| General ledger | Configurable chart of accounts, journals, periods and year-end close |
| Accounts receivable / payable | Invoices, bills, credit notes, payment terms, ageing reports |
| Multi-currency | Transactions in any currency with automatic exchange-rate revaluation |
| Multi-company | Separate legal entities with inter-company transactions and consolidation |
| Tax engine | Configurable VAT/GST/sales-tax rules per country and region |
| Banking | Bank feeds, automatic reconciliation, payment batches |
| Budgeting | Budgets by department, project or cost centre, with variance reports |
| Fixed assets | Asset register, depreciation schedules, disposals |
| Financial reports | P&L, balance sheet, cash flow, trial balance — live and drill-down |

</details>

<details>
<summary><b>🤝 Sales & CRM</b></summary>

| Feature | Description |
| --- | --- |
| Leads & contacts | Capture leads from web forms, email and imports; full activity history |
| Pipeline | Visual drag-and-drop deal stages with probability-weighted forecasts |
| Quotes & orders | Price lists, discounts, approvals, PDF quotes, one-click conversion to order |
| Customer portal | Customers view orders, invoices and payments online |
| Sales analytics | Win rate, deal cycle, quota attainment, revenue by rep and region |

</details>

<details>
<summary><b>📦 Inventory & Warehouses</b></summary>

| Feature | Description |
| --- | --- |
| Multi-warehouse stock | Real-time quantities by location, bin and batch |
| Serial & batch tracking | Full traceability with expiry dates |
| Reordering | Reorder points, safety stock and AI-suggested purchase quantities |
| Transfers & adjustments | Inter-warehouse transfers, cycle counts, write-offs |
| Mobile scanning | Barcode and RFID receiving, picking, packing and shipping |
| Valuation | FIFO, weighted average and standard costing |

</details>

<details>
<summary><b>🛒 Procurement</b></summary>

| Feature | Description |
| --- | --- |
| Purchase requests & orders | Requisitions, multi-level approvals, PO generation |
| Supplier management | Supplier catalogue, price comparisons, performance scorecards |
| Three-way matching | PO, goods receipt and supplier invoice matched automatically |
| Landed cost | Freight, duty and insurance allocated to item cost |

</details>

<details>
<summary><b>🏭 Manufacturing</b></summary>

| Feature | Description |
| --- | --- |
| Bills of materials | Multi-level BOMs with versions and alternatives |
| Work orders | Production planning, routing and shop-floor tracking |
| MRP | Material requirements planning from sales orders and forecasts |
| Quality control | Inspection plans, non-conformance tracking |
| Costing | Actual vs. standard cost of production |

</details>

<details>
<summary><b>📋 Projects & Services</b></summary>

| Feature | Description |
| --- | --- |
| Project planning | Tasks, milestones, Gantt and Kanban views |
| Timesheets & expenses | Logged against projects and billed automatically |
| Project accounting | Budgets, profitability and billing by milestone or time & material |

</details>

<details>
<summary><b>👥 HR & Payroll</b></summary>

| Feature | Description |
| --- | --- |
| Employee records | Profiles, contracts, documents, org chart |
| Attendance & leave | Shifts, clock-in (web/mobile/biometric), leave policies and approvals |
| Payroll | Multi-country payroll with configurable statutory deductions (e.g. EPF/ETF, WPS, PAYE), payslips and bank files |
| Recruitment | Job postings, applicant tracking, interview scheduling, offers |
| Performance | Goals, reviews and feedback cycles |
| Employee self-service | Payslips, leave requests and profile updates from mobile |

</details>

<details>
<summary><b>📊 Reports & Business Intelligence</b></summary>

| Feature | Description |
| --- | --- |
| Role-based dashboards | Executive, finance, sales, warehouse and HR views out of the box |
| Report builder | Drag-and-drop custom reports with filters, grouping and charts |
| Scheduled reports | Delivered by email on any schedule |
| Export | Excel, CSV and PDF, plus API access for external BI tools |

</details>

---

## 🤖 AI Copilot

The AI Copilot works across every module because every module shares one database.

| Capability | Example |
| --- | --- |
| **Ask in plain language** | *"What were our top 10 products by margin in Q3 in the Middle East?"* |
| **Demand forecasting** | Predicts next quarter's demand per SKU and suggests purchase orders |
| **Cash-flow intelligence** | Flags overdue invoices and drafts reminder emails for approval |
| **Anomaly detection** | Spots unusual expenses, duplicate bills and stock discrepancies |
| **Cost optimisation** | Finds savings such as freight consolidation or better supplier pricing |
| **Smart data entry** | Reads supplier invoices and receipts and pre-fills bills |

The Copilot only **suggests**; a person always approves actions that change data, and every AI action is recorded in the audit trail.

---

## 🏢 Who It's For

| Company size | How Codexus ERP fits |
| --- | --- |
| **Small businesses (5–50 users)** | Start with Finance, Sales and Inventory. Go live quickly with templates. |
| **Mid-size companies (50–500 users)** | Add Procurement, Manufacturing, HR & Payroll and multi-branch operations. |
| **Enterprises & groups (500+ users)** | Multi-company consolidation, advanced permissions, APIs and dedicated deployment. |

**Industries:** Retail & e-commerce · Wholesale & distribution · Manufacturing · Construction & engineering · Professional services · Healthcare & pharma · Hospitality · Logistics · Apparel & textiles · Agriculture & food

---

## 🏗️ Platform & Architecture

```mermaid
flowchart TB
    U["Web app · Mobile app · Customer portal"] --> G["API gateway<br/>authentication · rate limiting"]
    EXT["Third-party apps<br/>banks · e-commerce · BI tools"] --> G
    G --> S["Codexus ERP services<br/>Finance · Sales · Inventory · HR · ..."]
    S --> W["Workflow & rules engine"]
    S --> DB[("Primary database<br/>multi-tenant, per-company isolation")]
    S --> Q["Event bus"]
    Q --> AI["AI Copilot & analytics"]
    Q --> N["Notifications<br/>email · SMS · push"]
    DB --> B["Encrypted backups"]
```

**Platform principles**

- **One data model** — every module reads and writes the same records, so nothing gets out of sync.
- **API-first** — everything you can do in the UI is available through a documented REST API and webhooks.
- **Multi-tenant & multi-company** — strict data isolation between customers and between legal entities.
- **Localisation** — multiple languages, currencies, date/number formats, time zones and tax rules.
- **Extensible** — custom fields, forms, workflows and approval chains without writing code.
- **Scalable** — designed to grow from a single shop to a global group.

---

## 🔒 Security & Trust

| Area | Approach |
| --- | --- |
| Access control | Role-based permissions down to field level; approval limits per role |
| Authentication | Single sign-on (SAML/OIDC), multi-factor authentication |
| Encryption | TLS in transit; encryption at rest for databases and backups |
| Audit trail | Every create, update, delete and AI action logged with user and timestamp |
| Data protection | Designed to support GDPR-style data rights (export, correction, deletion) |
| Backups | Automated, encrypted backups with point-in-time recovery |
| Compliance goals | We plan to pursue independent certifications such as ISO 27001 and SOC 2 as the product matures |

---

## ☁️ Deployment Options

| Option | Best for |
| --- | --- |
| **Codexus Cloud (SaaS)** | Most customers — no servers, automatic updates, pay per user |
| **Private cloud** | Companies needing a dedicated instance in a chosen region |
| **On-premise** | Organisations with strict data-residency or regulatory needs |

---

## 🚀 Implementation Journey

```mermaid
flowchart LR
    A["1 · Discover<br/>map your processes"] --> B["2 · Configure<br/>industry template, settings"]
    B --> C["3 · Migrate<br/>import data from Excel or legacy ERP"]
    C --> D["4 · Train<br/>role-based training"]
    D --> E["5 · Go live<br/>with hypercare support"]
    E --> F["6 · Grow<br/>add modules, users, AI"]
```

---

## 🏷️ Editions

| | **Starter** | **Growth** | **Enterprise** |
| --- | :---: | :---: | :---: |
| Finance & Accounting | ✅ | ✅ | ✅ |
| Sales & CRM | ✅ | ✅ | ✅ |
| Inventory | ✅ | ✅ | ✅ |
| Procurement | — | ✅ | ✅ |
| HR & Payroll | — | ✅ | ✅ |
| Manufacturing & Projects | — | ✅ | ✅ |
| AI Copilot | Basic | Full | Full + custom models |
| Companies / entities | 1 | Up to 5 | Unlimited |
| API & webhooks | — | ✅ | ✅ |
| SSO & advanced permissions | — | — | ✅ |
| Deployment | Cloud | Cloud | Cloud, private cloud or on-premise |
| Support | Email | Priority | Dedicated success manager & SLA |

Pricing is shared on request — [contact us](#-contact) for a quote or a demo.

---

## 🗺️ Roadmap

| Phase | Scope | Status |
| --- | --- | --- |
| **Phase 0 — Foundation** | Brand, product vision, UI design system, architecture | 🟢 In progress |
| **Phase 1 — Core** | Codexus Core (users, roles, companies, audit), Finance & Accounting, Sales & CRM, Inventory | ⚪ Planned |
| **Phase 2 — Operations** | Procurement, HR & Payroll, Reports & BI, mobile app | ⚪ Planned |
| **Phase 3 — Intelligence** | AI Copilot, Manufacturing, Projects, public API & marketplace | ⚪ Planned |
| **Phase 4 — Scale** | Localisation packs, on-premise edition, certifications | ⚪ Planned |

---

## 📁 Repository Structure

```text
ERP-System/
├── docs/
│   └── assets/
│       ├── brand/          # Codexus logos (light/dark), icon mark, banner
│       └── screenshots/    # Product design concepts used in this README
├── LICENSE
└── README.md
```

Application source code, setup and developer instructions will be added here as Phase 1 development begins.

---

## 🎨 Brand

| Asset | Preview | Use |
| --- | --- | --- |
| Logo — light backgrounds | <img src="docs/assets/brand/codexus-logo-light.png" width="180"> | Documents, websites with white backgrounds |
| Logo — dark backgrounds | <img src="docs/assets/brand/codexus-logo-dark.png" width="180"> | Dark UI, presentations, banners |
| Icon mark | <img src="docs/assets/brand/codexus-mark-128.png" width="48"> | App icon, favicon, avatars |

| Colour | Hex | Role |
| --- | --- | --- |
| ![#020181](https://img.shields.io/badge/-%20%20%20%20%20-020181?style=flat-square) Codexus Navy | `#020181` | Primary brand colour, buttons, headings |
| ![#01FFFF](https://img.shields.io/badge/-%20%20%20%20%20-01FFFF?style=flat-square) Codexus Cyan | `#01FFFF` | Accent, highlights, active states |

---

## ❓ FAQ

<details>
<summary><b>Can we start small and add modules later?</b></summary>
Yes. Every edition shares the same platform, so adding a module or upgrading an edition keeps all your existing data and settings.
</details>

<details>
<summary><b>Can we migrate from spreadsheets or another ERP?</b></summary>
Yes. Guided import tools map your customers, suppliers, items, opening balances and employees from Excel/CSV, and our team supports migration from legacy systems.
</details>

<details>
<summary><b>Does it support our country's tax and payroll rules?</b></summary>
Tax and payroll rules are configurable per country. Localisation packs for specific countries are part of the roadmap; tell us where you operate and we'll share the plan.
</details>

<details>
<summary><b>Is our data safe in the cloud?</b></summary>
Data is encrypted in transit and at rest, isolated per customer, backed up automatically and protected by role-based access and full audit trails. Private-cloud and on-premise options are available for stricter requirements.
</details>

<details>
<summary><b>Can it connect to our other tools?</b></summary>
Yes. The REST API and webhooks connect Codexus ERP to banks, e-commerce platforms, payment gateways and BI tools.
</details>

<details>
<summary><b>When can we use it?</b></summary>
Codexus ERP is in active development. Contact us to join the early-access programme and help shape the product.
</details>

---

## 📬 Contact

**Codexus Technologies**

- 🌐 GitHub: [github.com/CodexusTechnologies](https://github.com/CodexusTechnologies)
- 💬 Questions, demos and early access: [open an issue](https://github.com/CodexusTechnologies/ERP-System/issues/new)

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).

<div align="center">
<br>
<img src="docs/assets/brand/codexus-mark-128.png" width="56" alt="Codexus mark">
<br>
<sub>© 2026 Codexus Technologies. Building the world's number one ERP.</sub>
</div>
