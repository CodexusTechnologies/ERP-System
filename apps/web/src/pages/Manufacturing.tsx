import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { RefSelect } from '../components/fields';
import { ResourcePage } from '../components/ResourcePage';
import { Badge, Loading, PageHeader, useToast } from '../components/ui';
import { api, post, put } from '../lib/api';
import { money, num } from '../lib/format';
import { useSession } from '../lib/session';

export function BomList() {
  return <ResourcePage entity="boms" subtitle="Recipes that turn components into finished goods." rowLink={(r) => `/boms/${r.id}`} createLink="/boms/new" />;
}

export function BomEditor() {
  const { id } = useParams();
  const isNew = id === 'new';
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const { can } = useSession();
  const { data, isLoading } = useQuery({ queryKey: ['boms', id], enabled: !isNew, queryFn: () => api(`/boms/${id}`) });
  const [form, setForm] = useState<any>({ name: '', product_id: null, output_qty: 1, active: true, notes: '', components: [{ component_id: null, quantity: 1 }] });
  useEffect(() => {
    if (data) setForm({ ...data, components: data.components.map((c: any) => ({ component_id: c.component_id, quantity: c.quantity })) });
  }, [data]);
  const save = useMutation({
    mutationFn: () => (isNew ? post('/boms', form) : put(`/boms/${id}`, form)),
    onSuccess: (r: any) => {
      toast('success', `Bill of materials ${r.code} saved`);
      qc.invalidateQueries({ queryKey: ['boms'] });
      if (isNew) navigate(`/boms/${r.id}`, { replace: true });
    },
    onError: (e: Error) => toast('error', e.message),
  });
  if (!isNew && isLoading) return <Loading />;
  const editable = can('manufacturing', 'write');
  return (
    <div>
      <Link to="/boms" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Bills of materials
      </Link>
      <PageHeader
        eyebrow="Manufacturing"
        title={isNew ? 'New bill of materials' : `${data.code} · ${data.name}`}
        subtitle={!isNew && <>Material cost per unit: <span className="font-medium text-ink">{money(data.unit_cost)}</span></>}
        actions={editable && <button className="btn-primary" onClick={() => save.mutate()} disabled={save.isPending}>Save</button>}
      />
      <div className="card mb-6 grid grid-cols-1 gap-4 p-5 sm:grid-cols-3">
        <div>
          <label className="label">Name</label>
          <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div>
          <label className="label">Finished product</label>
          <RefSelect entity="products" value={form.product_id} onChange={(v) => setForm({ ...form, product_id: v })} filter={(p) => p.type === 'goods'} />
        </div>
        <div>
          <label className="label">Output quantity</label>
          <input type="number" className="input" value={form.output_qty} onChange={(e) => setForm({ ...form, output_qty: Number(e.target.value) })} />
        </div>
      </div>
      <div className="card p-5">
        <div className="mb-3 font-semibold">Components</div>
        <div className="space-y-2">
          {form.components.map((c: any, i: number) => {
            const info = data?.components?.find((x: any) => x.component_id === c.component_id);
            return (
              <div key={i} className="flex items-center gap-3">
                <div className="flex-1">
                  <RefSelect
                    entity="products"
                    value={c.component_id}
                    filter={(p) => p.type !== 'service'}
                    onChange={(v) => setForm({ ...form, components: form.components.map((x: any, j: number) => (j === i ? { ...x, component_id: v } : x)) })}
                  />
                </div>
                <input
                  type="number"
                  step="any"
                  className="input w-28 text-right"
                  value={c.quantity}
                  onChange={(e) => setForm({ ...form, components: form.components.map((x: any, j: number) => (j === i ? { ...x, quantity: Number(e.target.value) } : x)) })}
                />
                {info && <span className="w-24 text-right text-sm tabular-nums text-muted">{money(info.cost_price * c.quantity)}</span>}
                <button className="btn-ghost p-2" onClick={() => setForm({ ...form, components: form.components.filter((_: any, j: number) => j !== i) })} disabled={form.components.length === 1}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
        <button className="btn-ghost mt-3 text-navy-700" onClick={() => setForm({ ...form, components: [...form.components, { component_id: null, quantity: 1 }] })}>
          <Plus className="h-4 w-4" /> Add component
        </button>
      </div>
    </div>
  );
}

/** Drawer actions for work orders: start / complete / cancel + material check. */
export function WorkOrderActions({ row, done }: { row: any; done: () => void }) {
  const toast = useToast();
  const { data } = useQuery({ queryKey: ['wo-req', row.id], queryFn: () => api(`/work-orders/${row.id}/requirements`) });
  const act = useMutation({
    mutationFn: (a: string) => post(`/work-orders/${row.id}/${a}`),
    onSuccess: () => {
      toast('success', 'Work order updated');
      done();
    },
    onError: (e: Error) => toast('error', e.message),
  });
  return (
    <>
      {data && ['planned', 'in_progress'].includes(row.status) && (
        <span className="mr-2 self-center text-xs">
          {data.can_produce ? <Badge tone="green">Materials available</Badge> : <Badge tone="red">Material shortage: {data.components.filter((c: any) => c.shortage > 0).map((c: any) => `${c.sku} (${num(c.shortage)})`).join(', ')}</Badge>}
        </span>
      )}
      {row.status === 'planned' && <button type="button" className="btn-secondary" onClick={() => act.mutate('start')}>Start</button>}
      {row.status === 'in_progress' && <button type="button" className="btn-secondary" onClick={() => act.mutate('complete')}>Complete</button>}
      {['planned', 'in_progress'].includes(row.status) && <button type="button" className="btn-danger" onClick={() => act.mutate('cancel')}>Cancel WO</button>}
    </>
  );
}
