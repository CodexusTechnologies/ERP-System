import { useQueries } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { recordLabel } from '../components/fields';
import { Empty, PageHeader, Spinner, StatusBadge } from '../components/ui';
import { api } from '../lib/api';
import { money } from '../lib/format';
import { useSession } from '../lib/session';

const TARGETS: { entity: string; to: (r: any) => string; detail?: (r: any) => string }[] = [
  { entity: 'customers', to: () => '/customers', detail: (r) => r.city ?? '' },
  { entity: 'suppliers', to: () => '/suppliers', detail: (r) => r.city ?? '' },
  { entity: 'products', to: () => '/products', detail: (r) => money(r.sale_price) },
  { entity: 'sales-orders', to: (r) => `/sales-orders/${r.id}`, detail: (r) => `${r.customer_id_label} · ${money(r.total)}` },
  { entity: 'purchase-orders', to: (r) => `/purchase-orders/${r.id}`, detail: (r) => `${r.supplier_id_label} · ${money(r.total)}` },
  { entity: 'invoices', to: (r) => `/invoices/${r.id}`, detail: (r) => `${r.customer_id_label} · ${money(r.total)}` },
  { entity: 'bills', to: (r) => `/bills/${r.id}`, detail: (r) => `${r.supplier_id_label} · ${money(r.total)}` },
  { entity: 'deals', to: () => '/deals', detail: (r) => money(r.value) },
  { entity: 'employees', to: () => '/employees', detail: (r) => r.job_title ?? '' },
  { entity: 'projects', to: (r) => `/projects/${r.id}`, detail: (r) => r.customer_id_label ?? '' },
];

export function SearchPage() {
  const [params] = useSearchParams();
  const q = params.get('q') ?? '';
  const { entities, can } = useSession();
  const targets = TARGETS.filter((t) => entities[t.entity] && can(entities[t.entity].module));
  const results = useQueries({
    queries: targets.map((t) => ({
      queryKey: [t.entity, 'search', q],
      queryFn: () => api(`/${t.entity}?search=${encodeURIComponent(q)}&pageSize=6`),
      enabled: !!q,
    })),
  });
  const loading = results.some((r) => r.isLoading);
  const groups = targets.map((t, i) => ({ t, rows: (results[i].data?.data ?? []) as any[] })).filter((g) => g.rows.length);

  return (
    <div>
      <PageHeader title={`Search results for “${q}”`} subtitle="Across customers, suppliers, products, orders, invoices, people and projects." />
      {loading && <div className="flex justify-center py-6"><Spinner /></div>}
      {!loading && groups.length === 0 && <Empty title="No matches" hint="Try a name, SKU, document number or email address." />}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {groups.map(({ t, rows }) => (
          <div key={t.entity} className="card p-4">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">{entities[t.entity].label}</div>
            <ul className="divide-y divide-line">
              {rows.map((r) => (
                <li key={r.id}>
                  <Link to={t.to(r)} className="flex items-center justify-between gap-3 py-2 text-sm hover:text-navy-700">
                    <span className="font-medium">{recordLabel(r)}</span>
                    <span className="flex items-center gap-2 text-xs text-muted">
                      {t.detail?.(r)} {r.status && <StatusBadge value={r.status} />}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
