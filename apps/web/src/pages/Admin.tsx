import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { DataTable } from '../components/DataTable';
import { Loading, PageHeader, StatusBadge, useToast } from '../components/ui';
import { api, put } from '../lib/api';
import { date, humanize } from '../lib/format';

export function Settings() {
  const toast = useToast();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['settings'], queryFn: () => api('/settings') });
  const [form, setForm] = useState<any>(null);
  useEffect(() => data && setForm(data), [data]);
  const save = useMutation({
    mutationFn: () => put('/settings', form),
    onSuccess: () => {
      toast('success', 'Company settings saved');
      qc.invalidateQueries({ queryKey: ['session'] });
    },
    onError: (e: Error) => toast('error', e.message),
  });
  if (isLoading || !form) return <Loading />;
  const field = (k: string, label: string, { wide, ...props }: any = {}) => (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <label className="label">{label}</label>
      <input className="input" value={form[k] ?? ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} {...props} />
    </div>
  );
  return (
    <div>
      <PageHeader eyebrow="Administration" title="Company settings" subtitle="Your organisation profile, currency and tax defaults." actions={<button className="btn-primary" onClick={() => save.mutate()}>Save changes</button>} />
      <div className="card grid max-w-3xl grid-cols-1 gap-4 p-6 sm:grid-cols-2">
        {field('name', 'Trading name')}
        {field('legal_name', 'Legal name')}
        {field('tax_id', 'Tax / VAT number')}
        {field('email', 'Email')}
        {field('phone', 'Phone')}
        {field('currency', 'Currency (ISO code)', { maxLength: 3 })}
        {field('address', 'Address', { wide: true })}
        <div>
          <label className="label">Default tax rate %</label>
          <input type="number" className="input" value={form.default_tax_rate} onChange={(e) => setForm({ ...form, default_tax_rate: Number(e.target.value) })} />
        </div>
        <div>
          <label className="label">Fiscal year starts in</label>
          <select className="input" value={form.fiscal_year_start} onChange={(e) => setForm({ ...form, fiscal_year_start: Number(e.target.value) })}>
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i + 1} value={i + 1}>{new Date(2000, i, 1).toLocaleString(undefined, { month: 'long' })}</option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}

export function AuditLog() {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useQuery({ queryKey: ['audit', page], queryFn: () => api(`/audit-log?page=${page}&pageSize=50`), placeholderData: (p) => p });
  return (
    <div>
      <PageHeader eyebrow="Administration" title="Audit log" subtitle="Every create, update, status change and sign-in, with who did it and when." />
      <DataTable
        loading={isLoading}
        rows={data?.data ?? []}
        page={page}
        pageSize={50}
        total={data?.total}
        onPage={setPage}
        columns={[
          { key: 'created_at', label: 'When', render: (r) => `${date(r.created_at)} ${new Date(r.created_at).toLocaleTimeString()}` },
          { key: 'user_name', label: 'User', render: (r) => r.user_name ?? 'System' },
          { key: 'action', label: 'Action', render: (r) => <StatusBadge value={r.action.replace('status:', '')} /> },
          { key: 'entity', label: 'Record', render: (r) => `${humanize(r.entity.replace(/-/g, ' '))} #${r.entity_id ?? ''}` },
          { key: 'details', label: 'Details', render: (r) => <span className="block max-w-md truncate font-mono text-xs text-muted">{r.details ? JSON.stringify(r.details) : ''}</span> },
        ]}
      />
    </div>
  );
}
