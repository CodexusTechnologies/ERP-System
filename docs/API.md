# Codexus ERP: REST API reference

Base URL: `/api` (for example `http://localhost:4000/api`). All requests and responses use JSON.

## Authentication

```http
POST /api/auth/login
{ "email": "admin@example.com", "password": "Demo@12345" }
→ { "token": "<jwt>", "user": { "id": 1, "name": "…", "role": "admin", "permissions": { … } } }
```

Send the token on every other request:

```
Authorization: Bearer <jwt>
```

| Method | Path | Description |
|---|---|---|
| POST | `/auth/login` | Sign in (throttled after 10 failed attempts per email and IP within 15 minutes) |
| GET | `/auth/me` | Current user and permissions |
| POST | `/auth/change-password` | `{ current_password, new_password }` |
| GET | `/meta` | Entity metadata (fields, types, references), roles and permissions, used to render the UI |
| GET | `/health` | Liveness and database check (no `/api` prefix, no auth) |

## Errors

| Status | Meaning | Body |
|---|---|---|
| 400 | Validation or business-rule error | `{ "error": "…", "details": { "field": ["message"] } }` |
| 401 | Missing or expired token | `{ "error": "…" }` |
| 403 | Role lacks permission for the module | `{ "error": "…" }` |
| 404 | Record not found | `{ "error": "…" }` |
| 409 | Duplicate value or record still referenced | `{ "error": "…" }` |

## Standard resource endpoints

Each of these resources supports the same five operations:

`customers`, `suppliers`, `products`, `product-categories`, `warehouses`, `deals`, `activities`, `accounts`, `departments`, `employees`, `leave-requests`, `projects`, `tasks`, `work-orders`

| Method | Path | Notes |
|---|---|---|
| GET | `/{resource}` | List. Query: `page`, `pageSize` (≤ 500), `search`, `sort`, `order=asc\|desc`, any field as an exact filter (`?status=active`, `?customer_id=4`, `?field=null`), `from` / `to` on the resource's date field |
| GET | `/{resource}/{id}` | One record. Reference fields include a `{field}_label` |
| POST | `/{resource}` | Create (validated against the entity definition). Codes such as `CUS-00015` are generated when blank |
| PUT | `/{resource}/{id}` | Partial update |
| DELETE | `/{resource}/{id}` | Delete (returns 409 if other records still reference it) |

List response:

```json
{ "data": [ … ], "total": 128, "page": 1, "pageSize": 25 }
```

Read-only lists: `payments`, `journal-entries` (plus POST for manual entries), `stock-movements` (plus POST for adjustments), `payroll-runs`, `boms` (plus custom create and update), `users` (admin only, plus custom create and update).

## Commercial documents

`sales-orders`, `purchase-orders`, `invoices` and `bills` support list, get (including `lines`), create, update and delete (draft only), plus workflow actions:

```json
POST /api/sales-orders
{
  "customer_id": 3,
  "warehouse_id": 1,
  "order_date": "2026-12-05",
  "notes": "Deliver to reception",
  "lines": [
    { "product_id": 1, "quantity": 12, "unit_price": 249, "discount_pct": 5, "tax_rate": 8 },
    { "description": "Custom engraving", "quantity": 1, "unit_price": 120 }
  ]
}
```

| Document | Action (`POST /{doc}/{id}/{action}`) | Effect |
|---|---|---|
| Sales order | `confirm` | draft → confirmed |
| | `deliver` | Checks stock, issues goods from the warehouse, posts COGS. → delivered |
| | `invoice` | Creates a draft invoice from the lines. → invoiced. Returns the invoice |
| | `cancel` | From draft or confirmed |
| Purchase order | `order` | draft → ordered |
| | `receive` | Receives goods into stock and updates product cost. → received |
| | `bill` | Creates a draft supplier bill. → billed. Returns the bill |
| | `cancel` | From draft or ordered |
| Invoice / bill | `issue` | Posts to the ledger (AR, revenue, tax / inventory or expense, input tax, AP). Sets the due date from payment terms |
| | `pay` | `{ amount, payment_date?, method?, reference? }`. Records a payment and posts it. → partial or paid |
| | `void` | Unpaid documents only. Reverses ledger postings |

## Module-specific endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/dashboard` | KPIs, trends and work queues filtered by the caller's permissions |
| GET | `/deals/pipeline` | Count, value and weighted value per stage |
| GET | `/stock-levels?warehouse_id=&search=` | On-hand quantity, value and low-stock flag per product |
| POST | `/stock-movements` | `{ product_id, warehouse_id, type: adjustment\|opening, quantity (signed), unit_cost?, note? }` |
| POST | `/stock-transfers` | `{ product_id, from_warehouse_id, to_warehouse_id, quantity }` |
| GET / POST | `/journal-entries`, GET `/journal-entries/{id}` | Manual entry: `{ entry_date, memo, lines: [{ account_id, debit, credit }] }`. Must balance |
| GET | `/accounts/{id}/ledger` | Account ledger with running balance |
| POST | `/leave-requests/{id}/approve\|reject\|cancel` | Pending requests only |
| GET / POST | `/payroll-runs`, GET `/payroll-runs/{id}` | Create with `{ period_start, period_end }`. Generates payslips |
| POST | `/payroll-runs/{id}/approve`, `/payroll-runs/{id}/pay` | Pay posts salaries, net pay and liabilities |
| GET | `/projects/{id}/overview` | Project, tasks and hours |
| GET / POST / PUT | `/boms`, `/boms/{id}` | `{ name, product_id, output_qty, components: [{ component_id, quantity }] }` |
| GET | `/work-orders/{id}/requirements` | Required vs available components |
| POST | `/work-orders/{id}/start\|complete\|cancel` | Complete consumes components and produces finished goods |
| GET | `/directory/users` | Active users (id, name) for any signed-in user |
| GET / PUT | `/settings` | Company profile (PUT requires admin) |
| GET | `/audit-log` | Admin only |

## Reports

| Path | Query |
|---|---|
| `/reports/profit-loss` | `from`, `to` (defaults: start of year to today) |
| `/reports/balance-sheet` | `as_of` |
| `/reports/trial-balance` | `as_of` |
| `/reports/aging` | `type=receivables\|payables` |
| `/reports/sales-summary` | `from`, `to` |
| `/reports/inventory-valuation` | (none) |
