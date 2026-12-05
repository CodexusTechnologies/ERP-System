import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { Printer } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Badge, Loading, PageHeader, Tabs } from '../components/ui';
import { api } from '../lib/api';
import { money, num, todayIso } from '../lib/format';
import { useSession } from '../lib/session';

type Tab = 'pl' | 'bs' | 'tb' | 'ar' | 'ap' | 'sales' | 'inv';

export function Reports() {
  const { can } = useSession();
  const fin = can('finance');
  const tabs = [
    ...(fin
      ? ([
          { value: 'pl', label: 'Profit & Loss' },
          { value: 'bs', label: 'Balance Sheet' },
          { value: 'tb', label: 'Trial Balance' },
          { value: 'ar', label: 'Receivables Aging' },
          { value: 'ap', label: 'Payables Aging' },
        ] as const)
      : []),
    ...(can('sales') ? ([{ value: 'sales', label: 'Sales Analysis' }] as const) : []),
    ...(can('inventory') ? ([{ value: 'inv', label: 'Inventory Valuation' }] as const) : []),
  ] as { value: Tab; label: string }[];
  const [tab, setTab] = useState<Tab>(tabs[0]?.value ?? 'sales');
  const year = todayIso().slice(0, 4);
  const [from, setFrom] = useState(`${year}-01-01`);
  const [to, setTo] = useState(todayIso());

  return (
    <div>
      <PageHeader
        eyebrow="Insights"
        title="Reports"
        subtitle="Financial statements and operational analytics, generated live from the ledger."
        actions={
          <div className="flex items-center gap-2 print:hidden">
            {['pl', 'sales'].includes(tab) && (
              <>
                <input type="date" className="input w-40" value={from} onChange={(e) => setFrom(e.target.value)} />
                <span className="text-muted">→</span>
              </>
            )}
            <input type="date" className="input w-40" value={to} onChange={(e) => setTo(e.target.value)} />
            <button className="btn-secondary" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print
            </button>
          </div>
        }
      />
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'pl' && <ProfitLoss from={from} to={to} />}
      {tab === 'bs' && <BalanceSheet asOf={to} />}
      {tab === 'tb' && <TrialBalance asOf={to} />}
      {(tab === 'ar' || tab === 'ap') && <Aging type={tab === 'ar' ? 'receivables' : 'payables'} />}
      {tab === 'sales' && <SalesAnalysis from={from} to={to} />}
      {tab === 'inv' && <InventoryValuation />}
    </div>
  );
}

function Statement({ sections, total }: { sections: { title: string; rows: { code: string; name: string; amount: number }[]; total: number }[]; total?: [string, number, boolean?] }) {
  return (
    <div className="card mx-auto max-w-3xl overflow-hidden">
      {sections.map((s) => (
        <div key={s.title} className="border-b border-line last:border-0">
          <div className="bg-canvas/70 px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-muted">{s.title}</div>
          {s.rows.map((r) => (
            <div key={r.code + r.name} className="flex justify-between px-6 py-2 text-sm">
              <span>
                <span className="mr-3 tabular-nums text-muted">{r.code}</span>
                {r.name}
              </span>
              <span className="tabular-nums">{money(r.amount)}</span>
            </div>
          ))}
          <div className="flex justify-between border-t border-dashed border-line px-6 py-2.5 text-sm font-semibold">
            <span>Total {s.title.toLowerCase()}</span>
            <span className="tabular-nums">{money(s.total)}</span>
          </div>
        </div>
      ))}
      {total && (
        <div className={clsx('flex justify-between px-6 py-4 text-base font-semibold text-white', total[2] === false ? 'bg-red-600' : 'bg-gradient-to-r from-navy-900 to-navy-700')}>
          <span>{total[0]}</span>
          <span className="tabular-nums">{money(total[1])}</span>
        </div>
      )}
    </div>
  );
}

function useReport(path: string) {
  return useQuery({ queryKey: ['report', path], queryFn: () => api(path) });
}

function ProfitLoss({ from, to }: { from: string; to: string }) {
  const { data, isLoading } = useReport(`/reports/profit-loss?from=${from}&to=${to}`);
  if (isLoading) return <Loading />;
  return (
    <Statement
      sections={[
        { title: 'Income', rows: data.income, total: data.total_income },
        { title: 'Expenses', rows: data.expenses, total: data.total_expenses },
      ]}
      total={['Net profit', data.net_profit, data.net_profit >= 0]}
    />
  );
}

function BalanceSheet({ asOf }: { asOf: string }) {
  const { data, isLoading } = useReport(`/reports/balance-sheet?as_of=${asOf}`);
  if (isLoading) return <Loading />;
  return (
    <>
      <div className="mx-auto mb-3 flex max-w-3xl justify-end">
        {data.balanced ? <Badge tone="green">Assets = Liabilities + Equity ✓</Badge> : <Badge tone="red">Out of balance</Badge>}
      </div>
      <Statement
        sections={[
          { title: 'Assets', rows: data.assets, total: data.total_assets },
          { title: 'Liabilities', rows: data.liabilities, total: data.total_liabilities },
          { title: 'Equity', rows: data.equity, total: data.total_equity },
        ]}
        total={['Liabilities + equity', data.total_liabilities + data.total_equity]}
      />
    </>
  );
}

function TrialBalance({ asOf }: { asOf: string }) {
  const { data, isLoading } = useReport(`/reports/trial-balance?as_of=${asOf}`);
  if (isLoading) return <Loading />;
  return (
    <div className="card mx-auto max-w-4xl overflow-hidden">
      <table className="min-w-full divide-y divide-line">
        <thead className="bg-canvas/70">
          <tr>
            <th className="th">Account</th>
            <th className="th">Type</th>
            <th className="th text-right">Debit</th>
            <th className="th text-right">Credit</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {data.rows.map((r: any) => (
            <tr key={r.code}>
              <td className="td">
                <span className="mr-3 text-muted">{r.code}</span>
                {r.name}
              </td>
              <td className="td capitalize text-muted">{r.type}</td>
              <td className="td text-right tabular-nums">{r.debit ? money(r.debit) : ''}</td>
              <td className="td text-right tabular-nums">{r.credit ? money(r.credit) : ''}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="bg-navy-900 text-white">
          <tr>
            <td className="td font-semibold" colSpan={2}>Totals</td>
            <td className="td text-right font-semibold tabular-nums">{money(data.total_debit)}</td>
            <td className="td text-right font-semibold tabular-nums">{money(data.total_credit)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function Aging({ type }: { type: 'receivables' | 'payables' }) {
  const { data, isLoading } = useReport(`/reports/aging?type=${type}`);
  if (isLoading) return <Loading />;
  const cols: [string, string][] = [['current', 'Current'], ['d1_30', '1–30 days'], ['d31_60', '31–60 days'], ['d61_90', '61–90 days'], ['d90_plus', '90+ days'], ['total', 'Total']];
  const sum = (k: string) => data.rows.reduce((s: number, r: any) => s + r[k], 0);
  return (
    <div className="card overflow-x-auto">
      <table className="min-w-full divide-y divide-line">
        <thead className="bg-canvas/70">
          <tr>
            <th className="th">{type === 'receivables' ? 'Customer' : 'Supplier'}</th>
            {cols.map(([k, l]) => (
              <th key={k} className="th text-right">{l}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {data.rows.map((r: any) => (
            <tr key={r.id}>
              <td className="td font-medium">{r.name}</td>
              {cols.map(([k]) => (
                <td key={k} className={clsx('td text-right tabular-nums', k === 'total' && 'font-semibold', ['d61_90', 'd90_plus'].includes(k) && r[k] > 0 && 'text-red-600')}>
                  {r[k] ? money(r[k]) : <span className="text-slate-300">—</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot className="bg-navy-900 text-white">
          <tr>
            <td className="td font-semibold">Total</td>
            {cols.map(([k]) => (
              <td key={k} className="td text-right font-semibold tabular-nums">{money(sum(k))}</td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="card p-5">
      <div className="mb-4 font-semibold">{title}</div>
      <div className="h-72">{children}</div>
    </div>
  );
}

function SalesAnalysis({ from, to }: { from: string; to: string }) {
  const { data, isLoading } = useReport(`/reports/sales-summary?from=${from}&to=${to}`);
  if (isLoading) return <Loading />;
  const total = data.by_month.reduce((s: number, r: any) => s + r.revenue, 0);
  const invoices = data.by_month.reduce((s: number, r: any) => s + r.invoices, 0);
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card p-5"><div className="text-sm text-muted">Revenue</div><div className="mt-1 text-2xl font-semibold">{money(total)}</div></div>
        <div className="card p-5"><div className="text-sm text-muted">Invoices</div><div className="mt-1 text-2xl font-semibold">{num(invoices)}</div></div>
        <div className="card p-5"><div className="text-sm text-muted">Average invoice</div><div className="mt-1 text-2xl font-semibold">{money(invoices ? total / invoices : 0)}</div></div>
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ChartCard title="Revenue by month">
          <ResponsiveContainer>
            <BarChart data={data.by_month}>
              <CartesianGrid stroke="#eef0f5" vertical={false} />
              <XAxis dataKey="month" fontSize={12} tickLine={false} axisLine={false} stroke="#8a8fa8" />
              <YAxis fontSize={12} tickLine={false} axisLine={false} stroke="#8a8fa8" tickFormatter={(v) => money(v, { compact: true })} width={64} />
              <Tooltip formatter={(v: any) => money(v)} cursor={{ fill: '#f2f2fd' }} />
              <Bar dataKey="revenue" fill="#020181" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Revenue by category">
          <ResponsiveContainer>
            <BarChart data={data.by_category} layout="vertical" margin={{ left: 24 }}>
              <XAxis type="number" hide />
              <YAxis type="category" dataKey="category" fontSize={12} tickLine={false} axisLine={false} width={110} stroke="#5f6380" />
              <Tooltip formatter={(v: any) => money(v)} cursor={{ fill: '#f2f2fd' }} />
              <Bar dataKey="revenue" fill="#00b8c4" radius={[0, 6, 6, 0]} barSize={26} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
}

function InventoryValuation() {
  const { data, isLoading } = useReport('/reports/inventory-valuation');
  if (isLoading) return <Loading />;
  return (
    <div className="card mx-auto max-w-4xl overflow-hidden">
      <table className="min-w-full divide-y divide-line">
        <thead className="bg-canvas/70">
          <tr>
            <th className="th">Warehouse</th>
            <th className="th">Category</th>
            <th className="th text-right">Quantity</th>
            <th className="th text-right">Value</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {data.rows.map((r: any, i: number) => (
            <tr key={i}>
              <td className="td font-medium">{r.warehouse}</td>
              <td className="td">{r.category}</td>
              <td className="td text-right tabular-nums">{num(r.quantity)}</td>
              <td className="td text-right tabular-nums">{money(r.value)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="bg-navy-900 text-white">
          <tr>
            <td className="td font-semibold" colSpan={3}>Total inventory value</td>
            <td className="td text-right font-semibold tabular-nums">{money(data.total_value)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
