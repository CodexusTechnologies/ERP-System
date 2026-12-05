# Architecture

## Overview

```mermaid
flowchart LR
  B[Browser · React SPA] -- JSON over HTTPS --> N[nginx]
  N -- /api --> A[API · Node.js + Express]
  N -- static files --> B
  A -- SQL --> P[(PostgreSQL)]
```

- **Web (`apps/web`)**: React 19 single-page app built with Vite. Tailwind CSS v4 with Codexus brand tokens, TanStack Query for data fetching and caching, Recharts for charts, React Router for navigation.
- **API (`apps/api`)**: TypeScript on Node.js 20+ with Express, `pg` for PostgreSQL, Zod for validation, JWT for sessions and bcrypt for password hashing.
- **Database**: PostgreSQL 14+. Schema in `apps/api/src/db/migrations/*.sql`, applied in order by `migrate.ts` and recorded in `schema_migrations`.

## API layers

| Layer | Location | Responsibility |
|---|---|---|
| Entry | `index.ts`, `app.ts` | Security headers (helmet), CORS, compression, JSON parsing, logging, router mounting, error handling |
| Core | `core/auth.ts`, `core/rbac.ts` | JWT verification; `READ` and `WRITE` role matrices per module; method-aware guards |
| Core | `core/entity.ts`, `core/crud.ts` | Entity definitions → Zod schemas → generic list/get/create/update/delete with search, filters, sorting, pagination, reference labels and computed (virtual) fields |
| Core | `core/documents.ts` | Shared engine for header + lines documents: totals, numbering, editable states, locking and named workflow actions |
| Core | `core/util.ts` | Money rounding, atomic document numbering (`sequences` table), audit logging, controllable clock (for seeding and tests) |
| Modules | `modules/*/entities.ts` | Declarative entity definitions |
| Modules | `modules/*/routes.ts` | Business actions (deliver, receive, issue, pay, complete, payroll…) |
| Finance | `modules/finance/posting.ts` | `postJournal()` validates balance and writes the journal; `reverseJournals()` for voids |
| Inventory | `modules/inventory/stock.ts` | `moveStock()` writes the immutable stock ledger and blocks negative stock |

### Adding a new module

1. Add tables in a new migration, e.g. `002_quality.sql`.
2. Declare entities in `modules/quality/entities.ts` (fields, labels, references, permissions module).
3. Register them in `modules/registry.ts` and add the module to `MODULES`, `READ` and `WRITE` in `core/rbac.ts`.
4. Create `modules/quality/routes.ts` with `crudRouter(entity, router)` plus any business actions, and mount it in `app.ts`.
5. Add navigation entries in `apps/web/src/lib/nav.ts`. Generic list and form pages work immediately; add custom pages only where you need special UX.

## Accounting model

System accounts are located by `accounts.system_key`. Automatic postings:

| Event | Debit | Credit |
|---|---|---|
| Invoice issued | Accounts receivable (total) | Sales revenue (net), Sales tax payable (tax) |
| Customer receipt | Bank | Accounts receivable |
| Bill issued | Inventory (stocked lines) and/or Operating expenses (other lines), Input tax | Accounts payable |
| Supplier payment | Accounts payable | Bank |
| Delivery | Cost of goods sold | Inventory (at product cost) |
| Payroll paid | Salaries & wages (gross) | Bank (net), Payroll liabilities (deductions and tax) |
| Void | Mirror image of the original postings | |

Reports read only from `journal_lines`, so the trial balance and balance sheet always reconcile.

## Inventory model

`stock_movements` is an append-only ledger (receipt, delivery, adjustment, transfer, production in/out, opening). On-hand quantity is `SUM(quantity)` per product and warehouse. Outgoing movements lock the product row and are rejected if they would make stock negative. Valuation uses the product's current cost (updated from purchase receipts and production).

## Security

- Passwords hashed with bcrypt (10 rounds). Hashes are never returned by the API.
- Stateless JWT sessions (default 12 h). In production the API refuses to start without a strong `JWT_SECRET`.
- Role-based access per module for read and write, enforced on the server. The UI also hides what a role cannot use.
- All SQL is parameterised. Dynamic identifiers come only from the server-side entity registry and pass an identifier check.
- Every mutation writes to `audit_log` with user, action, entity and details.
- helmet security headers, CORS allow-list and JSON body size limit.

## Performance notes

- Lists are paginated server-side and indexed on date and foreign-key columns used by reports.
- Computed fields (balances, on-hand quantity, progress) use correlated sub-queries. For very large datasets, move them to materialised views or summary tables. See the roadmap.
