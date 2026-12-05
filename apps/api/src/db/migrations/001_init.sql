-- =====================================================================
-- Codexus ERP — initial schema
-- Modules: Core, CRM, Sales, Purchasing, Inventory, Finance, HR,
--          Projects, Manufacturing
-- =====================================================================

-- ---------------------------------------------------------------------
-- Core
-- ---------------------------------------------------------------------
CREATE TABLE company_settings (
  id              INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  name            TEXT NOT NULL DEFAULT 'My Company',
  legal_name      TEXT,
  tax_id          TEXT,
  email           TEXT,
  phone           TEXT,
  address         TEXT,
  currency        TEXT NOT NULL DEFAULT 'USD',
  fiscal_year_start INT NOT NULL DEFAULT 1 CHECK (fiscal_year_start BETWEEN 1 AND 12),
  default_tax_rate NUMERIC(6,2) NOT NULL DEFAULT 0,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'viewer'
                CHECK (role IN ('admin','manager','accountant','sales','purchasing','warehouse','hr','viewer')),
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sequences (
  key     TEXT PRIMARY KEY,
  prefix  TEXT NOT NULL,
  next_no INT  NOT NULL DEFAULT 1,
  padding INT  NOT NULL DEFAULT 5
);

CREATE TABLE audit_log (
  id         BIGSERIAL PRIMARY KEY,
  user_id    INT REFERENCES users(id) ON DELETE SET NULL,
  action     TEXT NOT NULL,
  entity     TEXT NOT NULL,
  entity_id  TEXT,
  details    JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX audit_log_entity_idx ON audit_log (entity, entity_id);
CREATE INDEX audit_log_created_idx ON audit_log (created_at DESC);

-- ---------------------------------------------------------------------
-- Parties
-- ---------------------------------------------------------------------
CREATE TABLE customers (
  id            SERIAL PRIMARY KEY,
  code          TEXT UNIQUE,
  name          TEXT NOT NULL,
  email         TEXT,
  phone         TEXT,
  address       TEXT,
  city          TEXT,
  country       TEXT,
  tax_id        TEXT,
  payment_terms INT NOT NULL DEFAULT 30,
  credit_limit  NUMERIC(14,2) NOT NULL DEFAULT 0,
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE suppliers (
  id            SERIAL PRIMARY KEY,
  code          TEXT UNIQUE,
  name          TEXT NOT NULL,
  email         TEXT,
  phone         TEXT,
  address       TEXT,
  city          TEXT,
  country       TEXT,
  tax_id        TEXT,
  payment_terms INT NOT NULL DEFAULT 30,
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------
-- Inventory
-- ---------------------------------------------------------------------
CREATE TABLE product_categories (
  id   SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE products (
  id            SERIAL PRIMARY KEY,
  sku           TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  description   TEXT,
  category_id   INT REFERENCES product_categories(id) ON DELETE SET NULL,
  type          TEXT NOT NULL DEFAULT 'goods' CHECK (type IN ('goods','service','raw_material')),
  uom           TEXT NOT NULL DEFAULT 'pcs',
  cost_price    NUMERIC(14,2) NOT NULL DEFAULT 0,
  sale_price    NUMERIC(14,2) NOT NULL DEFAULT 0,
  tax_rate      NUMERIC(6,2)  NOT NULL DEFAULT 0,
  reorder_level NUMERIC(14,3) NOT NULL DEFAULT 0,
  barcode       TEXT,
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE warehouses (
  id       SERIAL PRIMARY KEY,
  code     TEXT NOT NULL UNIQUE,
  name     TEXT NOT NULL,
  address  TEXT,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE stock_movements (
  id           BIGSERIAL PRIMARY KEY,
  product_id   INT NOT NULL REFERENCES products(id),
  warehouse_id INT NOT NULL REFERENCES warehouses(id),
  quantity     NUMERIC(14,3) NOT NULL CHECK (quantity <> 0),
  unit_cost    NUMERIC(14,2) NOT NULL DEFAULT 0,
  type         TEXT NOT NULL CHECK (type IN ('receipt','delivery','adjustment','transfer','production_in','production_out','opening')),
  reference    TEXT,
  note         TEXT,
  moved_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by   INT REFERENCES users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX stock_movements_product_idx ON stock_movements (product_id, warehouse_id);

CREATE VIEW stock_levels AS
SELECT p.id AS product_id, w.id AS warehouse_id,
       COALESCE(SUM(m.quantity), 0)::NUMERIC(14,3) AS quantity
FROM products p
CROSS JOIN warehouses w
LEFT JOIN stock_movements m ON m.product_id = p.id AND m.warehouse_id = w.id
WHERE p.type <> 'service'
GROUP BY p.id, w.id;

-- ---------------------------------------------------------------------
-- CRM
-- ---------------------------------------------------------------------
CREATE TABLE crm_deals (
  id             SERIAL PRIMARY KEY,
  title          TEXT NOT NULL,
  contact_name   TEXT,
  company_name   TEXT,
  email          TEXT,
  phone          TEXT,
  customer_id    INT REFERENCES customers(id) ON DELETE SET NULL,
  stage          TEXT NOT NULL DEFAULT 'new'
                 CHECK (stage IN ('new','qualified','proposal','negotiation','won','lost')),
  source         TEXT CHECK (source IN ('website','referral','campaign','cold_call','event','partner','other')),
  value          NUMERIC(14,2) NOT NULL DEFAULT 0,
  probability    INT NOT NULL DEFAULT 10 CHECK (probability BETWEEN 0 AND 100),
  expected_close DATE,
  owner_id       INT REFERENCES users(id) ON DELETE SET NULL,
  notes          TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE crm_activities (
  id         SERIAL PRIMARY KEY,
  deal_id    INT REFERENCES crm_deals(id) ON DELETE CASCADE,
  type       TEXT NOT NULL CHECK (type IN ('call','email','meeting','task','note')),
  subject    TEXT NOT NULL,
  due_date   DATE,
  done       BOOLEAN NOT NULL DEFAULT FALSE,
  owner_id   INT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------
-- Commercial documents (shared shape: header + lines)
-- ---------------------------------------------------------------------
CREATE TABLE sales_orders (
  id            SERIAL PRIMARY KEY,
  number        TEXT NOT NULL UNIQUE,
  customer_id   INT NOT NULL REFERENCES customers(id),
  warehouse_id  INT REFERENCES warehouses(id),
  order_date    DATE NOT NULL DEFAULT CURRENT_DATE,
  delivery_date DATE,
  status        TEXT NOT NULL DEFAULT 'draft'
                CHECK (status IN ('draft','confirmed','delivered','invoiced','cancelled')),
  notes         TEXT,
  subtotal      NUMERIC(14,2) NOT NULL DEFAULT 0,
  discount_total NUMERIC(14,2) NOT NULL DEFAULT 0,
  tax_total     NUMERIC(14,2) NOT NULL DEFAULT 0,
  total         NUMERIC(14,2) NOT NULL DEFAULT 0,
  created_by    INT REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sales_order_lines (
  id          SERIAL PRIMARY KEY,
  document_id INT NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
  product_id  INT REFERENCES products(id),
  description TEXT,
  quantity    NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
  unit_price  NUMERIC(14,2) NOT NULL DEFAULT 0,
  discount_pct NUMERIC(6,2) NOT NULL DEFAULT 0,
  tax_rate    NUMERIC(6,2)  NOT NULL DEFAULT 0,
  line_total  NUMERIC(14,2) NOT NULL DEFAULT 0
);

CREATE TABLE purchase_orders (
  id            SERIAL PRIMARY KEY,
  number        TEXT NOT NULL UNIQUE,
  supplier_id   INT NOT NULL REFERENCES suppliers(id),
  warehouse_id  INT REFERENCES warehouses(id),
  order_date    DATE NOT NULL DEFAULT CURRENT_DATE,
  expected_date DATE,
  status        TEXT NOT NULL DEFAULT 'draft'
                CHECK (status IN ('draft','ordered','received','billed','cancelled')),
  notes         TEXT,
  subtotal      NUMERIC(14,2) NOT NULL DEFAULT 0,
  discount_total NUMERIC(14,2) NOT NULL DEFAULT 0,
  tax_total     NUMERIC(14,2) NOT NULL DEFAULT 0,
  total         NUMERIC(14,2) NOT NULL DEFAULT 0,
  created_by    INT REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE purchase_order_lines (
  id          SERIAL PRIMARY KEY,
  document_id INT NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  product_id  INT REFERENCES products(id),
  description TEXT,
  quantity    NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
  unit_price  NUMERIC(14,2) NOT NULL DEFAULT 0,
  discount_pct NUMERIC(6,2) NOT NULL DEFAULT 0,
  tax_rate    NUMERIC(6,2)  NOT NULL DEFAULT 0,
  line_total  NUMERIC(14,2) NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------------
-- Finance
-- ---------------------------------------------------------------------
CREATE TABLE accounts (
  id        SERIAL PRIMARY KEY,
  code      TEXT NOT NULL UNIQUE,
  name      TEXT NOT NULL,
  type      TEXT NOT NULL CHECK (type IN ('asset','liability','equity','income','expense')),
  parent_id INT REFERENCES accounts(id) ON DELETE SET NULL,
  system_key TEXT UNIQUE,
  description TEXT,
  active    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE journal_entries (
  id          SERIAL PRIMARY KEY,
  number      TEXT NOT NULL UNIQUE,
  entry_date  DATE NOT NULL DEFAULT CURRENT_DATE,
  memo        TEXT,
  source      TEXT NOT NULL DEFAULT 'manual',
  source_ref  TEXT,
  total       NUMERIC(14,2) NOT NULL DEFAULT 0,
  created_by  INT REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE journal_lines (
  id         SERIAL PRIMARY KEY,
  entry_id   INT NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
  account_id INT NOT NULL REFERENCES accounts(id),
  description TEXT,
  debit      NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (debit >= 0),
  credit     NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (credit >= 0),
  CHECK (debit = 0 OR credit = 0)
);
CREATE INDEX journal_lines_account_idx ON journal_lines (account_id);

CREATE TABLE invoices (
  id            SERIAL PRIMARY KEY,
  number        TEXT NOT NULL UNIQUE,
  customer_id   INT NOT NULL REFERENCES customers(id),
  sales_order_id INT REFERENCES sales_orders(id) ON DELETE SET NULL,
  issue_date    DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date      DATE,
  status        TEXT NOT NULL DEFAULT 'draft'
                CHECK (status IN ('draft','issued','partial','paid','void')),
  notes         TEXT,
  subtotal      NUMERIC(14,2) NOT NULL DEFAULT 0,
  discount_total NUMERIC(14,2) NOT NULL DEFAULT 0,
  tax_total     NUMERIC(14,2) NOT NULL DEFAULT 0,
  total         NUMERIC(14,2) NOT NULL DEFAULT 0,
  amount_paid   NUMERIC(14,2) NOT NULL DEFAULT 0,
  created_by    INT REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE invoice_lines (
  id          SERIAL PRIMARY KEY,
  document_id INT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  product_id  INT REFERENCES products(id),
  description TEXT,
  quantity    NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
  unit_price  NUMERIC(14,2) NOT NULL DEFAULT 0,
  discount_pct NUMERIC(6,2) NOT NULL DEFAULT 0,
  tax_rate    NUMERIC(6,2)  NOT NULL DEFAULT 0,
  line_total  NUMERIC(14,2) NOT NULL DEFAULT 0
);

CREATE TABLE bills (
  id            SERIAL PRIMARY KEY,
  number        TEXT NOT NULL UNIQUE,
  supplier_id   INT NOT NULL REFERENCES suppliers(id),
  purchase_order_id INT REFERENCES purchase_orders(id) ON DELETE SET NULL,
  supplier_ref  TEXT,
  issue_date    DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date      DATE,
  status        TEXT NOT NULL DEFAULT 'draft'
                CHECK (status IN ('draft','issued','partial','paid','void')),
  notes         TEXT,
  subtotal      NUMERIC(14,2) NOT NULL DEFAULT 0,
  discount_total NUMERIC(14,2) NOT NULL DEFAULT 0,
  tax_total     NUMERIC(14,2) NOT NULL DEFAULT 0,
  total         NUMERIC(14,2) NOT NULL DEFAULT 0,
  amount_paid   NUMERIC(14,2) NOT NULL DEFAULT 0,
  created_by    INT REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE bill_lines (
  id          SERIAL PRIMARY KEY,
  document_id INT NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
  product_id  INT REFERENCES products(id),
  description TEXT,
  quantity    NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
  unit_price  NUMERIC(14,2) NOT NULL DEFAULT 0,
  discount_pct NUMERIC(6,2) NOT NULL DEFAULT 0,
  tax_rate    NUMERIC(6,2)  NOT NULL DEFAULT 0,
  line_total  NUMERIC(14,2) NOT NULL DEFAULT 0
);

CREATE TABLE payments (
  id           SERIAL PRIMARY KEY,
  number       TEXT NOT NULL UNIQUE,
  direction    TEXT NOT NULL CHECK (direction IN ('in','out')),
  invoice_id   INT REFERENCES invoices(id) ON DELETE SET NULL,
  bill_id      INT REFERENCES bills(id) ON DELETE SET NULL,
  customer_id  INT REFERENCES customers(id),
  supplier_id  INT REFERENCES suppliers(id),
  amount       NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  method       TEXT NOT NULL DEFAULT 'bank_transfer'
               CHECK (method IN ('cash','bank_transfer','card','cheque','online')),
  reference    TEXT,
  created_by   INT REFERENCES users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------
-- Human Resources
-- ---------------------------------------------------------------------
CREATE TABLE departments (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  manager_id INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE employees (
  id            SERIAL PRIMARY KEY,
  employee_no   TEXT NOT NULL UNIQUE,
  first_name    TEXT NOT NULL,
  last_name     TEXT NOT NULL,
  email         TEXT,
  phone         TEXT,
  department_id INT REFERENCES departments(id) ON DELETE SET NULL,
  job_title     TEXT,
  employment_type TEXT NOT NULL DEFAULT 'full_time'
                CHECK (employment_type IN ('full_time','part_time','contract','intern')),
  hire_date     DATE,
  base_salary   NUMERIC(14,2) NOT NULL DEFAULT 0,
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','on_leave','terminated')),
  user_id       INT REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE departments ADD CONSTRAINT departments_manager_fk
  FOREIGN KEY (manager_id) REFERENCES employees(id) ON DELETE SET NULL;

CREATE TABLE leave_requests (
  id          SERIAL PRIMARY KEY,
  employee_id INT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  leave_type  TEXT NOT NULL CHECK (leave_type IN ('annual','sick','casual','maternity','paternity','unpaid')),
  start_date  DATE NOT NULL,
  end_date    DATE NOT NULL,
  days        NUMERIC(5,1) NOT NULL DEFAULT 1,
  reason      TEXT,
  status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','cancelled')),
  approved_by INT REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);

CREATE TABLE payroll_runs (
  id           SERIAL PRIMARY KEY,
  number       TEXT NOT NULL UNIQUE,
  period_start DATE NOT NULL,
  period_end   DATE NOT NULL,
  status       TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','paid')),
  total_gross  NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_deductions NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_net    NUMERIC(14,2) NOT NULL DEFAULT 0,
  created_by   INT REFERENCES users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE payslips (
  id             SERIAL PRIMARY KEY,
  payroll_run_id INT NOT NULL REFERENCES payroll_runs(id) ON DELETE CASCADE,
  employee_id    INT NOT NULL REFERENCES employees(id),
  gross          NUMERIC(14,2) NOT NULL DEFAULT 0,
  allowances     NUMERIC(14,2) NOT NULL DEFAULT 0,
  deductions     NUMERIC(14,2) NOT NULL DEFAULT 0,
  tax            NUMERIC(14,2) NOT NULL DEFAULT 0,
  net            NUMERIC(14,2) NOT NULL DEFAULT 0,
  UNIQUE (payroll_run_id, employee_id)
);

-- ---------------------------------------------------------------------
-- Projects
-- ---------------------------------------------------------------------
CREATE TABLE projects (
  id          SERIAL PRIMARY KEY,
  code        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  customer_id INT REFERENCES customers(id) ON DELETE SET NULL,
  manager_id  INT REFERENCES employees(id) ON DELETE SET NULL,
  status      TEXT NOT NULL DEFAULT 'planning'
              CHECK (status IN ('planning','active','on_hold','completed','cancelled')),
  start_date  DATE,
  end_date    DATE,
  budget      NUMERIC(14,2) NOT NULL DEFAULT 0,
  description TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE project_tasks (
  id              SERIAL PRIMARY KEY,
  project_id      INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title           TEXT NOT NULL,
  description     TEXT,
  assignee_id     INT REFERENCES employees(id) ON DELETE SET NULL,
  status          TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','in_progress','review','done')),
  priority        TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high','urgent')),
  due_date        DATE,
  estimated_hours NUMERIC(8,2) NOT NULL DEFAULT 0,
  logged_hours    NUMERIC(8,2) NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------
-- Manufacturing
-- ---------------------------------------------------------------------
CREATE TABLE boms (
  id          SERIAL PRIMARY KEY,
  code        TEXT NOT NULL UNIQUE,
  product_id  INT NOT NULL REFERENCES products(id),
  name        TEXT NOT NULL,
  output_qty  NUMERIC(14,3) NOT NULL DEFAULT 1 CHECK (output_qty > 0),
  active      BOOLEAN NOT NULL DEFAULT TRUE,
  notes       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE bom_lines (
  id           SERIAL PRIMARY KEY,
  bom_id       INT NOT NULL REFERENCES boms(id) ON DELETE CASCADE,
  component_id INT NOT NULL REFERENCES products(id),
  quantity     NUMERIC(14,3) NOT NULL CHECK (quantity > 0)
);

CREATE TABLE work_orders (
  id            SERIAL PRIMARY KEY,
  number        TEXT NOT NULL UNIQUE,
  bom_id        INT NOT NULL REFERENCES boms(id),
  warehouse_id  INT NOT NULL REFERENCES warehouses(id),
  quantity      NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
  status        TEXT NOT NULL DEFAULT 'planned'
                CHECK (status IN ('planned','in_progress','completed','cancelled')),
  planned_start DATE,
  planned_end   DATE,
  completed_at  TIMESTAMPTZ,
  notes         TEXT,
  created_by    INT REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Helpful indexes for reporting
CREATE INDEX invoices_issue_date_idx ON invoices (issue_date);
CREATE INDEX bills_issue_date_idx ON bills (issue_date);
CREATE INDEX sales_orders_date_idx ON sales_orders (order_date);
CREATE INDEX purchase_orders_date_idx ON purchase_orders (order_date);
