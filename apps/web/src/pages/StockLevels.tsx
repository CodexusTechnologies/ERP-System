import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeftRight, Boxes, PackagePlus, Search } from 'lucide-react';
import { useState } from 'react';
import { DataTable } from '../components/DataTable';
import { RefSelect } from '../components/fields';
import { Badge, Kpi, Modal, PageHeader, useToast } from '../components/ui';
import { api, post } from '../lib/api';
import { money, num } from '../lib/format';
import { useSession } from '../lib/session';

export function StockLevels() {
  const { can } = useSession();
  const qc = useQueryClient();
  const toast = useToast();
  const [warehouse, setWarehouse] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<'adjust' | 'transfer' | null>(null);
  const [form, setForm] = useState<any>({});
  const qs = new URLSearchParams();
  if (warehouse) qs.set('warehouse_id', String(warehouse));
  if (search) qs.set('search', search);
  const { data, isLoading } = useQuery({ queryKey: ['stock-levels', qs.toString()], queryFn: () => api(`/stock-levels?${qs}`), placeholderData: (p) => p });
  const rows = (data?.data ?? []) as any[];

  const submit = useMutation({
    mutationFn: () => (modal === 'adjust' ? post('/stock-movements', { ...form, type: 'adjustment' }) : post('/stock-transfers', form)),
    onSuccess: () => {
      toast('success', modal === 'adjust' ? 'Stock adjusted' : 'Transfer posted');
      qc.invalidateQueries();
      setModal(null);
      setForm({});
    },
    onError: (e: Error) => toast('error', e.message),
  });

  const value = rows.reduce((s, r) => s + r.stock_value, 0);
  const low = rows.filter((r) => r.low_stock).length;

  return (
    <div>
      <PageHeader
        eyebrow="Inventory"
        title="Stock levels"
        subtitle="Real-time quantity on hand and valuation, computed from the stock ledger."
        actions={
          can('inventory', 'write') && (
            <>
              <button className="btn-secondary" onClick={() => setModal('transfer')}>
                <ArrowLeftRight className="h-4 w-4" /> Transfer
              </button>
              <button className="btn-primary" onClick={() => setModal('adjust')}>
                <PackagePlus className="h-4 w-4" /> Adjust stock
              </button>
            </>
          )
        }
      />
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Kpi label="Stock value" value={money(value)} icon={<Boxes className="h-4 w-4" />} />
        <Kpi label="Stocked products" value={num(rows.length)} tone="cyan" />
        <Kpi label="Below reorder level" value={num(low)} tone={low ? 'red' : 'green'} icon={<AlertTriangle className="h-4 w-4" />} />
      </div>
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder="Search SKU or name…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="w-64">
          <RefSelect entity="warehouses" value={warehouse} onChange={setWarehouse} placeholder="All warehouses" />
        </div>
      </div>
      <DataTable
        loading={isLoading}
        rows={rows.map((r) => ({ ...r, id: r.product_id }))}
        columns={[
          { key: 'sku', label: 'SKU', render: (r) => <span className="font-medium text-navy-700">{r.sku}</span> },
          { key: 'name', label: 'Product' },
          { key: 'category', label: 'Category', render: (r) => r.category ?? '—' },
          { key: 'on_hand', label: 'On hand', align: 'right', render: (r) => <span className="tabular-nums">{num(r.on_hand, 3)} {r.uom}</span> },
          { key: 'reorder_level', label: 'Reorder at', align: 'right', render: (r) => <span className="tabular-nums">{num(r.reorder_level)}</span> },
          { key: 'cost_price', label: 'Unit cost', align: 'right', render: (r) => money(r.cost_price) },
          { key: 'stock_value', label: 'Value', align: 'right', render: (r) => <span className="font-medium tabular-nums">{money(r.stock_value)}</span> },
          { key: 'low_stock', label: 'Status', render: (r) => (r.low_stock ? <Badge tone="red">Reorder</Badge> : <Badge tone="green">OK</Badge>) },
        ]}
      />

      <Modal
        open={!!modal}
        onClose={() => setModal(null)}
        title={modal === 'adjust' ? 'Stock adjustment' : 'Transfer between warehouses'}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setModal(null)}>Cancel</button>
            <button className="btn-primary" onClick={() => submit.mutate()} disabled={submit.isPending}>Post</button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="label">Product</label>
            <RefSelect entity="products" value={form.product_id} onChange={(v) => setForm({ ...form, product_id: v })} filter={(p) => p.type !== 'service'} />
          </div>
          {modal === 'adjust' ? (
            <div>
              <label className="label">Warehouse</label>
              <RefSelect entity="warehouses" value={form.warehouse_id} onChange={(v) => setForm({ ...form, warehouse_id: v })} />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">From</label>
                <RefSelect entity="warehouses" value={form.from_warehouse_id} onChange={(v) => setForm({ ...form, from_warehouse_id: v })} />
              </div>
              <div>
                <label className="label">To</label>
                <RefSelect entity="warehouses" value={form.to_warehouse_id} onChange={(v) => setForm({ ...form, to_warehouse_id: v })} />
              </div>
            </div>
          )}
          <div>
            <label className="label">{modal === 'adjust' ? 'Quantity (+ add / − remove)' : 'Quantity'}</label>
            <input type="number" step="any" className="input" value={form.quantity ?? ''} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label">Note</label>
            <input className="input" value={form.note ?? ''} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </div>
        </div>
      </Modal>
    </div>
  );
}
