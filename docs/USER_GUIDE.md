# Codexus ERP: User guide

This guide walks through everyday tasks. Screens follow the same pattern everywhere: a **list** with search, status filters, sortable columns and **Export** (CSV), plus a **New** button. Clicking a row opens a quick-edit drawer or, for documents, a full page.

## 1. Getting started

1. Sign in with your email and password. Administrators create users under **Administration → Users & Roles**.
2. Set up your company under **Administration → Company Settings**: name, tax number, **currency**, default tax rate and fiscal-year start.
3. Review the **Chart of Accounts** (Finance). Accounts marked with a system key are used for automatic postings. Rename them freely but do not delete them.
4. Create **Warehouses**, **Product Categories** and **Products** (Inventory). Record opening stock with **Stock Levels → Adjust stock**.
5. Add **Customers** (Sales) and **Suppliers** (Purchasing), including payment terms.
6. Add **Departments** and **Employees** (Human Resources) if you will use payroll.

## 2. Selling (order to cash)

1. **CRM → Pipeline**: track opportunities and drag cards between stages. Win probability updates automatically.
2. **Sales → Sales Orders → New sales order**: pick the customer, add lines (choosing a product fills in price and tax), then **Save draft**.
3. **Confirm order**, then **Deliver goods**. Stock is checked and reduced, and cost of goods sold is posted.
4. **Create invoice** opens a draft invoice copied from the order. Review it and click **Issue invoice** to post revenue, tax and receivables.
5. When the customer pays, click **Register receipt**. Partial payments are supported. The status moves to *Partial* or *Paid*.
6. Watch **Reports → Receivables Aging** to follow up overdue invoices. Overdue invoices are flagged in red.

## 3. Buying (procure to pay)

1. **Purchasing → Purchase Orders → New**: pick the supplier and lines (cost prices are suggested), then **Place order**.
2. When goods arrive, click **Receive goods**. Stock increases and product cost updates.
3. **Create bill** produces a draft supplier bill. **Approve bill** posts it to inventory/expenses and payables.
4. **Register payment** when you pay the supplier.
5. Bills for services such as rent or utilities can be created directly under **Finance → Supplier Bills** with free-text lines.

## 4. Inventory

- **Stock Levels** shows on-hand quantity, value and reorder status per product, filterable by warehouse.
- **Adjust stock** for counts, damages or opening balances. **Transfer** moves stock between warehouses.
- **Stock Movements** is the complete, unchangeable history of every movement and its reference document.

## 5. Manufacturing

1. **Bills of Materials → New**: choose the finished product and list components with quantities. Material cost per unit is calculated.
2. **Work Orders → New**: choose the BOM, warehouse and quantity. Open the work order to see whether materials are available.
3. **Start**, then **Complete**: components are consumed and finished goods are added to stock at material cost.

## 6. Finance

- **Customer Invoices / Supplier Bills**: issue, register payments, or **Void** unpaid documents (postings are reversed automatically).
- **Payments** lists all receipts and payments.
- **Journal Entries**: every automatic posting is visible here. Use **New journal entry** for accruals, depreciation or corrections. Debits must equal credits.
- **Reports**: Profit & Loss (any period), Balance Sheet and Trial Balance (any date), Receivables and Payables Aging, Sales Analysis, Inventory Valuation. Use **Print** to save as PDF.

## 7. Human resources

- **Employees** and **Departments** hold your organisation structure and base salaries.
- **Leave Requests**: employees' requests are created as *Pending*. Managers open a request and **Approve** or **Reject** it.
- **Payroll → Run payroll**: choose the period. A payslip is generated for each active employee. **Approve**, then **Mark as paid** to post salaries to the ledger. The default calculation (8% contributions, 12% tax above a 1,500 threshold) is in `apps/api/src/modules/hr/routes.ts` and should be configured for your country.

## 8. Projects

- **Projects** track customer, manager, budget, dates and progress.
- Open a project to use its **Kanban board**: drag tasks from *To do* to *Done*. Estimated and logged hours roll up automatically.

## 9. Roles

| Role | Typical user |
|---|---|
| Administrator | IT or owner: full access, users, settings, audit log |
| Manager | General manager: all business modules |
| Accountant | Finance team |
| Sales | Sales reps and account managers |
| Purchasing | Buyers |
| Warehouse | Store keepers and production |
| HR | People team, including payroll |
| Viewer | Auditors and investors (read-only) |

## 10. Tips

- Use the **search bar** at the top to find any customer, product, order or invoice.
- Every list can be exported to CSV for Excel.
- Documents can only be edited while in **Draft**. After that, use workflow actions so the books stay correct.
