import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ArrowUpRight, Banknote, Boxes, FileWarning, Receipt, TrendingUp, Users, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Empty, Kpi, Loading, PageHeader, StatusBadge } from '../components/ui';
import { api } from '../lib/api';
import { humanize, money, num, relative } from '../lib/format';
import { useSession } from '../lib/session';

const NAVY = '#020181';
const CYAN = '#00b8c4';

const monthLabel = (m: string) => new Date(m + '-01T00:00:00').toLocaleDateString(undefined, { month: 'short' });

function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 font-medium">{label}</div>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          <span className="text-muted">{humanize(p.dataKey)}</span>
          <span className="ml-auto font-medium tabular-nums">{money(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

export function Dashboard() {
  const { user, company } = useSession();
  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: () => api('/dashboard') });
  if (isLoading || !data) return <Loading label="Preparing your dashboard…" />;
  const k = data.kpis;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const trend = (data.revenue_trend ?? []).map((r: any) => ({ ...r, label: monthLabel(r.month) }));
  const pipelineOrder = ['new', 'qualified', 'proposal', 'negotiation'];
  const pipeline = pipelineOrder.map((s) => data.pipeline?.find((p: any) => p.stage === s) ?? { stage: s, count: 0, value: 0 });

  return (
    <div>
      <PageHeader
        eyebrow={company.name}
        title={`${greeting}, ${user.name.split(' ')[0]}`}
        subtitle="Here is how the business is performing today."
      />

      {k && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi label="Revenue (year to date)" value={money(k.revenue_ytd, { compact: true })} hint={`${money(k.revenue_mtd, { compact: true })} this month`} icon={<TrendingUp className="h-4 w-4" />} />
          <Kpi label="Cash in bank" value={money(k.cash_balance, { compact: true })} hint="Operating account balance" icon={<Banknote className="h-4 w-4" />} tone="cyan" />
          <Kpi
            label="Receivables"
            value={money(k.receivables, { compact: true })}
            hint={<span className={k.overdue_receivables > 0 ? 'text-red-600' : ''}>{money(k.overdue_receivables, { compact: true })} overdue</span>}
            icon={<Receipt className="h-4 w-4" />}
            tone="amber"
          />
          <Kpi label="Payables" value={money(k.payables, { compact: true })} hint={`${k.open_purchase_orders} open purchase orders`} icon={<Wallet className="h-4 w-4" />} tone="green" />
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        {trend.length > 0 && (
          <div className="card p-5 xl:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <div className="font-semibold">Revenue vs purchases</div>
                <div className="text-xs text-muted">Last 12 months, excluding tax</div>
              </div>
              <div className="flex gap-4 text-xs text-muted">
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: NAVY }} />Revenue</span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: CYAN }} />Purchases</span>
              </div>
            </div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} margin={{ left: 0, right: 8, top: 4 }}>
                  <defs>
                    <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={NAVY} stopOpacity={0.25} />
                      <stop offset="100%" stopColor={NAVY} stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="pur" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={CYAN} stopOpacity={0.25} />
                      <stop offset="100%" stopColor={CYAN} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#eef0f5" vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} stroke="#8a8fa8" />
                  <YAxis tickLine={false} axisLine={false} fontSize={12} stroke="#8a8fa8" tickFormatter={(v) => money(v, { compact: true })} width={64} />
                  <Tooltip content={<ChartTooltip />} />
                  <Area type="monotone" dataKey="revenue" stroke={NAVY} strokeWidth={2.5} fill="url(#rev)" />
                  <Area type="monotone" dataKey="purchases" stroke={CYAN} strokeWidth={2} fill="url(#pur)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {data.pipeline && (
          <div className="card p-5">
            <div className="mb-1 flex items-center justify-between">
              <div className="font-semibold">Sales pipeline</div>
              <Link to="/crm/pipeline" className="flex items-center gap-1 text-xs font-medium text-navy-600 hover:underline">
                Open board <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="mb-4 text-xs text-muted">{money(pipeline.reduce((s: number, p: any) => s + p.value, 0), { compact: true })} in open deals</div>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pipeline.map((p: any) => ({ ...p, label: humanize(p.stage) }))} layout="vertical" margin={{ left: 8, right: 16 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} fontSize={12} width={84} stroke="#5f6380" />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f2f2fd' }} />
                  <Bar dataKey="value" fill={NAVY} radius={[0, 6, 6, 0]} barSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3">
        {data.top_customers && (
          <div className="card p-5">
            <div className="mb-3 font-semibold">Top customers this year</div>
            <ul className="space-y-3">
              {data.top_customers.map((c: any, i: number) => {
                const max = data.top_customers[0]?.revenue || 1;
                return (
                  <li key={c.id}>
                    <div className="flex justify-between text-sm">
                      <span className="truncate"><span className="mr-2 text-muted">{i + 1}</span>{c.name}</span>
                      <span className="font-medium tabular-nums">{money(c.revenue, { compact: true })}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-gradient-to-r from-navy-700 to-cyan-600" style={{ width: `${(c.revenue / max) * 100}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {data.top_products && (
          <div className="card p-5">
            <div className="mb-3 font-semibold">Best-selling products</div>
            <table className="w-full text-sm">
              <tbody className="divide-y divide-line">
                {data.top_products.map((p: any) => (
                  <tr key={p.id}>
                    <td className="py-2">
                      <div className="font-medium">{p.name}</div>
                      <div className="text-xs text-muted">{p.sku} · {num(p.quantity)} sold</div>
                    </td>
                    <td className="py-2 text-right font-medium tabular-nums">{money(p.revenue, { compact: true })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="space-y-6">
          {(data.hr || data.projects || k) && (
            <div className="card grid grid-cols-2 gap-4 p-5">
              {k && <Stat label="Inventory value" value={money(k.inventory_value, { compact: true })} icon={<Boxes className="h-4 w-4" />} />}
              {k && <Stat label="Open sales orders" value={num(k.open_sales_orders)} icon={<FileWarning className="h-4 w-4" />} />}
              {data.hr && <Stat label="Active employees" value={num(data.hr.active_employees)} icon={<Users className="h-4 w-4" />} />}
              {data.hr && <Stat label="Leave to approve" value={num(data.hr.pending_leave)} icon={<AlertTriangle className="h-4 w-4" />} />}
              {data.projects && <Stat label="Active projects" value={num(data.projects.active_projects)} />}
              {data.projects && <Stat label="Overdue tasks" value={num(data.projects.overdue_tasks)} />}
            </div>
          )}
          {data.low_stock && (
            <div className="card p-5">
              <div className="mb-3 flex items-center justify-between">
                <div className="font-semibold">Low stock alerts</div>
                <Link to="/inventory/stock" className="text-xs font-medium text-navy-600 hover:underline">View stock</Link>
              </div>
              {data.low_stock.length === 0 ? (
                <div className="text-sm text-muted">All products are above their reorder levels.</div>
              ) : (
                <ul className="space-y-2 text-sm">
                  {data.low_stock.map((p: any) => (
                    <li key={p.id} className="flex justify-between">
                      <span className="truncate">{p.name}</span>
                      <span className="font-medium text-red-600 tabular-nums">{num(p.on_hand)} / {num(p.reorder_level)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="card mt-6 p-5">
        <div className="mb-3 font-semibold">Recent activity</div>
        {data.recent_activity.length === 0 ? (
          <Empty title="No activity yet" />
        ) : (
          <ul className="divide-y divide-line">
            {data.recent_activity.map((a: any, i: number) => (
              <li key={i} className="flex items-center gap-3 py-2.5 text-sm">
                <StatusBadge value={a.action.replace('status:', '')} />
                <span className="text-muted">{a.user_name ?? 'System'}</span>
                <span>
                  {humanize(a.entity.replace(/-/g, ' '))} #{a.entity_id}
                </span>
                <span className="ml-auto text-xs text-muted">{relative(a.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, icon }: { label: string; value: string; icon?: ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-xs text-muted">{icon}{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}
