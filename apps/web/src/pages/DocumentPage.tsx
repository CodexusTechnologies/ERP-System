import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { ArrowLeft, Check, Plus, Printer, Trash2 } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { RefSelect, useOptions } from '../components/fields';
import { Badge, Loading, Modal, PageHeader, StatusBadge, useToast } from '../components/ui';
import { api, del, post, put } from '../lib/api';
import { date, humanize, money, todayIso } from '../lib/format';
import { useSession, type Module } from '../lib/session';

interface DocAction {
  name: string;
  label: string;
  when: string[];
  tone?: 'primary' | 'secondary' | 'danger';
  confirm?: string;
  goTo?: string; // navigate to resulting document type
}

interface DocKind {
  module: Module;
  title: string;
  singular: string;
  party: 'customer_id' | 'supplier_id';
  partyEntity: 'customers' | 'suppliers';
  partyLabel: string;
  dates: [string, string][];
  warehouse?: boolean;
  supplierRef?: boolean;
  price: 'sale_price' | 'cost_price';
  flow: string[];
  actions: DocAction[];
  payable?: boolean;
}

export const DOC_KINDS: Record<string, DocKind> = {
  'sales-orders': {
    module: 'sales', title: 'Sales Orders', singular: 'Sales Order', party: 'customer_id', partyEntity: 'customers', partyLabel: 'Customer',
    dates: [['order_date', 'Order date'], ['delivery_date', 'Delivery date']], warehouse: true, price: 'sale_price',
    flow: ['draft', 'confirmed', 'delivered', 'invoiced'],
    actions: [
      { name: 'confirm', label: 'Confirm order', when: ['draft'], tone: 'primary' },
      { name: 'deliver', label: 'Deliver goods', when: ['confirmed'], tone: 'primary', confirm: 'Ship all lines from the warehouse now?' },
      { name: 'invoice', label: 'Create invoice', when: ['confirmed', 'delivered'], tone: 'secondary', goTo: 'invoices' },
      { name: 'cancel', label: 'Cancel', when: ['draft', 'confirmed'], tone: 'danger', confirm: 'Cancel this order?' },
    ],
  },
  'purchase-orders': {
    module: 'purchasing', title: 'Purchase Orders', singular: 'Purchase Order', party: 'supplier_id', partyEntity: 'suppliers', partyLabel: 'Supplier',
    dates: [['order_date', 'Order date'], ['expected_date', 'Expected date']], warehouse: true, price: 'cost_price',
    flow: ['draft', 'ordered', 'received', 'billed'],
    actions: [
      { name: 'order', label: 'Place order', when: ['draft'], tone: 'primary' },
      { name: 'receive', label: 'Receive goods', when: ['ordered'], tone: 'primary', confirm: 'Receive all lines into stock?' },
      { name: 'bill', label: 'Create bill', when: ['received'], tone: 'secondary', goTo: 'bills' },
      { name: 'cancel', label: 'Cancel', when: ['draft', 'ordered'], tone: 'danger', confirm: 'Cancel this purchase order?' },
    ],
  },
  invoices: {
    module: 'finance', title: 'Customer Invoices', singular: 'Invoice', party: 'customer_id', partyEntity: 'customers', partyLabel: 'Customer',
    dates: [['issue_date', 'Issue date'], ['due_date', 'Due date']], price: 'sale_price', payable: true,
    flow: ['draft', 'issued', 'partial', 'paid'],
    actions: [
      { name: 'issue', label: 'Issue invoice', when: ['draft'], tone: 'primary', confirm: 'Issue and post this invoice to the ledger?' },
      { name: 'void', label: 'Void', when: ['draft', 'issued'], tone: 'danger', confirm: 'Void this invoice? Ledger postings will be reversed.' },
    ],
  },
  bills: {
    module: 'finance', title: 'Supplier Bills', singular: 'Bill', party: 'supplier_id', partyEntity: 'suppliers', partyLabel: 'Supplier',
    dates: [['issue_date', 'Bill date'], ['due_date', 'Due date']], supplierRef: true, price: 'cost_price', payable: true,
    flow: ['draft', 'issued', 'partial', 'paid'],
    actions: [
      { name: 'issue', label: 'Approve bill', when: ['draft'], tone: 'primary', confirm: 'Approve and post this bill to the ledger?' },
      { name: 'void', label: 'Void', when: ['draft', 'issued'], tone: 'danger', confirm: 'Void this bill? Ledger postings will be reversed.' },
    ],
  },
};

interface Line {
  product_id: number | null;
  description: string;
  quantity: number;
  unit_price: number;
  discount_pct: number;
  tax_rate: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
function totals(lines: Line[]) {
  let sub = 0, disc = 0, tax = 0;
  for (const l of lines) {
    const g = r2(l.quantity * l.unit_price);
    const d = r2((g * (l.discount_pct || 0)) / 100);
    sub += g;
    disc += d;
    tax += r2(((g - d) * (l.tax_rate || 0)) / 100);
  }
  return { sub: r2(sub), disc: r2(disc), tax: r2(tax), total: r2(sub - disc + tax) };
}

export function DocumentPage({ kind: kindKey }: { kind: string }) {
  const kind = DOC_KINDS[kindKey];
  const { id } = useParams();
  const isNew = id === 'new';
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const { can, company } = useSession();
  const canWrite = can(kind.module, 'write');
  const { data: products = [] } = useOptions('products');

  const { data: doc, isLoading } = useQuery({
    queryKey: [kindKey, 'doc', id],
    enabled: !isNew,
    queryFn: () => api(`/${kindKey}/${id}`),
  });

  const [header, setHeader] = useState<Record<string, any>>({});
  const [lines, setLines] = useState<Line[]>([]);
  const [payOpen, setPayOpen] = useState(false);

  useEffect(() => {
    if (isNew) {
      setHeader({ [kind.dates[0][0]]: todayIso() });
      setLines([{ product_id: null, description: '', quantity: 1, unit_price: 0, discount_pct: 0, tax_rate: company.default_tax_rate ?? 0 }]);
    } else if (doc) {
      setHeader(doc);
      setLines(doc.lines.map((l: any) => ({ product_id: l.product_id, description: l.description ?? '', quantity: l.quantity, unit_price: l.unit_price, discount_pct: l.discount_pct, tax_rate: l.tax_rate })));
    }
  }, [doc, isNew, kind, company.default_tax_rate]);

  const status: string = isNew ? 'draft' : (doc?.status ?? 'draft');
  const editable = canWrite && status === 'draft';
  const t = totals(lines);

  const save = useMutation({
    mutationFn: () => {
      const body: Record<string, any> = { [kind.party]: header[kind.party], notes: header.notes || null, lines };
      for (const [f] of kind.dates) body[f] = header[f] || (f === kind.dates[0][0] ? todayIso() : null);
      if (kind.warehouse) body.warehouse_id = header.warehouse_id || null;
      if (kind.supplierRef) body.supplier_ref = header.supplier_ref || null;
      return isNew ? post(`/${kindKey}`, body) : put(`/${kindKey}/${id}`, body);
    },
    onSuccess: (d: any) => {
      toast('success', `${kind.singular} ${d.number} saved`);
      qc.invalidateQueries({ queryKey: [kindKey] });
      if (isNew) navigate(`/${kindKey}/${d.id}`, { replace: true });
    },
    onError: (e: Error) => toast('error', e.message),
  });

  const act = useMutation({
    mutationFn: ({ action, body }: { action: DocAction | { name: string; label: string }; body?: any }) => post(`/${kindKey}/${id}/${action.name}`, body),
    onSuccess: (res: any, { action }) => {
      toast('success', `${action.label} — done`);
      qc.invalidateQueries();
      setPayOpen(false);
      if ('goTo' in action && action.goTo && res?.id) navigate(`/${action.goTo}/${res.id}`);
    },
    onError: (e: Error) => toast('error', e.message),
  });

  const remove = useMutation({
    mutationFn: () => del(`/${kindKey}/${id}`),
    onSuccess: () => {
      toast('success', `${kind.singular} deleted`);
      qc.invalidateQueries({ queryKey: [kindKey] });
      navigate(`/${kindKey}`);
    },
    onError: (e: Error) => toast('error', e.message),
  });

  if (!isNew && (isLoading || !doc)) return <Loading />;

  const setLine = (i: number, patch: Partial<Line>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const pickProduct = (i: number, pid: number | null) => {
    const p = products.find((x: any) => x.id === pid);
    setLine(i, p ? { product_id: pid, description: p.name, unit_price: p[kind.price] || p.cost_price || 0, tax_rate: p.tax_rate } : { product_id: null });
  };
  const outstanding = doc ? r2(doc.total - (doc.amount_paid ?? 0)) : 0;
  const overdue = kind.payable && doc && ['issued', 'partial'].includes(doc.status) && doc.due_date && doc.due_date < todayIso();
  const flowIndex = kind.flow.indexOf(status === 'partial' ? 'partial' : status);

  return (
    <div>
      <Link to={`/${kindKey}`} className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink print:hidden">
        <ArrowLeft className="h-4 w-4" /> {kind.title}
      </Link>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            {isNew ? `New ${kind.singular.toLowerCase()}` : `${kind.singular} ${doc.number}`}
            {!isNew && <StatusBadge value={status} />}
            {overdue && <Badge tone="red">Overdue</Badge>}
          </span>
        }
        subtitle={!isNew && doc[`${kind.party}_label`]}
        actions={
          <div className="flex flex-wrap gap-2 print:hidden">
            {!isNew && (
              <button className="btn-secondary" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> Print / PDF
              </button>
            )}
            {editable && !isNew && (
              <button className="btn-danger" onClick={() => window.confirm('Delete this draft?') && remove.mutate()}>
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            {editable && (
              <button className="btn-secondary" onClick={() => save.mutate()} disabled={save.isPending || !header[kind.party]}>
                {save.isPending ? 'Saving…' : 'Save draft'}
              </button>
            )}
            {!isNew &&
              canWrite &&
              kind.actions
                .filter((a) => a.when.includes(status))
                .map((a) => (
                  <button
                    key={a.name}
                    className={a.tone === 'danger' ? 'btn-danger' : a.tone === 'secondary' ? 'btn-secondary' : 'btn-primary'}
                    disabled={act.isPending}
                    onClick={() => (!a.confirm || window.confirm(a.confirm)) && act.mutate({ action: a })}
                  >
                    {a.tone === 'primary' && <Check className="h-4 w-4" />} {a.label}
                  </button>
                ))}
            {kind.payable && canWrite && ['issued', 'partial'].includes(status) && (
              <button className="btn-primary" onClick={() => setPayOpen(true)}>
                {kindKey === 'invoices' ? 'Register receipt' : 'Register payment'}
              </button>
            )}
          </div>
        }
      />

      {!isNew && status !== 'cancelled' && status !== 'void' && (
        <ol className="mb-6 flex flex-wrap items-center gap-2 print:hidden">
          {kind.flow.map((s, i) => (
            <li key={s} className="flex items-center gap-2">
              <span
                className={clsx(
                  'flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium',
                  i < flowIndex && 'bg-navy-50 text-navy-700',
                  i === flowIndex && 'bg-navy-700 text-white shadow-[0_0_0_3px_rgba(1,255,255,0.25)]',
                  i > flowIndex && 'bg-white text-muted ring-1 ring-line',
                )}
              >
                {i < flowIndex && <Check className="h-3 w-3" />} {humanize(s)}
              </span>
              {i < kind.flow.length - 1 && <span className="h-px w-6 bg-line" />}
            </li>
          ))}
        </ol>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <div className="card grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="label">{kind.partyLabel} *</label>
              {editable ? (
                <RefSelect entity={kind.partyEntity} value={header[kind.party]} onChange={(v) => setHeader({ ...header, [kind.party]: v })} required />
              ) : (
                <div className="py-2 text-sm font-medium">{doc?.[`${kind.party}_label`]}</div>
              )}
            </div>
            {kind.dates.map(([f, label]) => (
              <div key={f}>
                <label className="label">{label}</label>
                {editable ? (
                  <input type="date" className="input" value={header[f] ?? ''} onChange={(e) => setHeader({ ...header, [f]: e.target.value })} />
                ) : (
                  <div className={clsx('py-2 text-sm', f === 'due_date' && overdue && 'font-medium text-red-600')}>{date(header[f])}</div>
                )}
              </div>
            ))}
            {kind.warehouse && (
              <div className="sm:col-span-2">
                <label className="label">Warehouse</label>
                {editable ? (
                  <RefSelect entity="warehouses" value={header.warehouse_id} onChange={(v) => setHeader({ ...header, warehouse_id: v })} placeholder="Default warehouse" />
                ) : (
                  <div className="py-2 text-sm">{doc?.warehouse_id_label ?? 'Default warehouse'}</div>
                )}
              </div>
            )}
            {kind.supplierRef && (
              <div className="sm:col-span-2">
                <label className="label">Supplier reference</label>
                {editable ? (
                  <input className="input" value={header.supplier_ref ?? ''} onChange={(e) => setHeader({ ...header, supplier_ref: e.target.value })} />
                ) : (
                  <div className="py-2 text-sm">{doc?.supplier_ref ?? '—'}</div>
                )}
              </div>
            )}
          </div>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-line">
                <thead className="bg-canvas/70">
                  <tr>
                    <th className="th w-[34%]">Product / description</th>
                    <th className="th text-right">Qty</th>
                    <th className="th text-right">Unit price</th>
                    <th className="th text-right">Disc %</th>
                    <th className="th text-right">Tax %</th>
                    <th className="th text-right">Amount</th>
                    {editable && <th className="th" />}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {lines.map((l, i) => {
                    const amount = r2(l.quantity * l.unit_price * (1 - (l.discount_pct || 0) / 100));
                    return editable ? (
                      <tr key={i} className="align-top">
                        <td className="min-w-[300px] px-3 py-2">
                          <select className="input mb-1.5" value={l.product_id ?? ''} onChange={(e) => pickProduct(i, e.target.value ? Number(e.target.value) : null)}>
                            <option value="">— Free-text line —</option>
                            {products
                              .filter((p: any) => p.active !== false && (kind.price === 'cost_price' || p.type !== 'raw_material'))
                              .map((p: any) => (
                                <option key={p.id} value={p.id}>
                                  {p.sku} · {p.name}
                                </option>
                              ))}
                          </select>
                          <input className="input" placeholder="Description" value={l.description} onChange={(e) => setLine(i, { description: e.target.value })} />
                        </td>
                        {(['quantity', 'unit_price', 'discount_pct', 'tax_rate'] as const).map((f) => (
                          <td key={f} className="px-2 py-2">
                            <input type="number" step="any" min={0} className="input w-24 text-right tabular-nums" value={l[f]} onChange={(e) => setLine(i, { [f]: Number(e.target.value) })} />
                          </td>
                        ))}
                        <td className="px-3 py-4 text-right text-sm font-medium tabular-nums">{money(amount)}</td>
                        <td className="px-2 py-2">
                          <button className="btn-ghost p-2" onClick={() => setLines(lines.filter((_, j) => j !== i))} disabled={lines.length === 1} aria-label="Remove line">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ) : (
                      <tr key={i}>
                        <td className="td">
                          <div className="font-medium">{l.description}</div>
                          {doc?.lines[i]?.product_sku && <div className="text-xs text-muted">{doc.lines[i].product_sku}</div>}
                        </td>
                        <td className="td text-right tabular-nums">{l.quantity} {doc?.lines[i]?.product_uom ?? ''}</td>
                        <td className="td text-right tabular-nums">{money(l.unit_price)}</td>
                        <td className="td text-right tabular-nums">{l.discount_pct ? `${l.discount_pct}%` : '—'}</td>
                        <td className="td text-right tabular-nums">{l.tax_rate}%</td>
                        <td className="td text-right font-medium tabular-nums">{money(amount)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {editable && (
              <div className="border-t border-line p-3">
                <button className="btn-ghost text-navy-700" onClick={() => setLines([...lines, { product_id: null, description: '', quantity: 1, unit_price: 0, discount_pct: 0, tax_rate: company.default_tax_rate ?? 0 }])}>
                  <Plus className="h-4 w-4" /> Add line
                </button>
              </div>
            )}
          </div>

          <div className="card p-5">
            <label className="label">Notes</label>
            {editable ? (
              <textarea className="input min-h-[70px]" value={header.notes ?? ''} onChange={(e) => setHeader({ ...header, notes: e.target.value })} />
            ) : (
              <p className="text-sm text-muted">{header.notes || '—'}</p>
            )}
          </div>
        </div>

        <aside className="space-y-4">
          <div className="card overflow-hidden">
            <div className="bg-gradient-to-br from-navy-900 to-navy-700 px-5 py-4 text-white">
              <div className="text-xs uppercase tracking-wider text-cyan-brand/80">Total</div>
              <div className="mt-1 text-3xl font-semibold tabular-nums">{money(t.total)}</div>
            </div>
            <dl className="space-y-2 px-5 py-4 text-sm">
              <Row label="Subtotal" value={money(t.sub)} />
              <Row label="Discount" value={t.disc ? `− ${money(t.disc)}` : money(0)} />
              <Row label="Tax" value={money(t.tax)} />
              {kind.payable && doc && (
                <>
                  <div className="my-2 border-t border-line" />
                  <Row label="Paid" value={money(doc.amount_paid)} />
                  <Row label="Balance due" value={<span className={outstanding > 0 ? 'text-navy-700' : 'text-emerald-600'}>{money(outstanding)}</span>} strong />
                </>
              )}
            </dl>
          </div>
          {!isNew && <LinkedRecords kindKey={kindKey} doc={doc} />}
        </aside>
      </div>

      {payOpen && doc && <PaymentModal kindKey={kindKey} outstanding={outstanding} onClose={() => setPayOpen(false)} onSubmit={(body) => act.mutate({ action: { name: 'pay', label: 'Payment registered' }, body })} pending={act.isPending} />}
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: ReactNode; strong?: boolean }) {
  return (
    <div className={clsx('flex justify-between', strong && 'text-base font-semibold')}>
      <dt className={strong ? '' : 'text-muted'}>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

function LinkedRecords({ kindKey, doc }: { kindKey: string; doc: any }) {
  const { can } = useSession();
  const payFilter = kindKey === 'invoices' ? `invoice_id=${doc.id}` : kindKey === 'bills' ? `bill_id=${doc.id}` : null;
  const { data: payments } = useQuery({
    queryKey: ['payments', payFilter],
    enabled: !!payFilter && can('finance'),
    queryFn: () => api(`/payments?${payFilter}&pageSize=50`),
  });
  const links: [string, string][] = [];
  if (doc.sales_order_id) links.push([`/sales-orders/${doc.sales_order_id}`, `Sales order ${doc.sales_order_id_label}`]);
  if (doc.purchase_order_id) links.push([`/purchase-orders/${doc.purchase_order_id}`, `Purchase order ${doc.purchase_order_id_label}`]);
  if (!links.length && !payments?.data?.length) return null;
  return (
    <div className="card p-5 text-sm">
      <div className="mb-2 font-semibold">Related</div>
      <ul className="space-y-2">
        {links.map(([to, label]) => (
          <li key={to}>
            <Link to={to} className="text-navy-600 hover:underline">{label}</Link>
          </li>
        ))}
        {payments?.data?.map((p: any) => (
          <li key={p.id} className="flex justify-between">
            <span>
              {p.number} <span className="text-muted">· {date(p.payment_date)} · {humanize(p.method)}</span>
            </span>
            <span className="font-medium tabular-nums">{money(p.amount)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PaymentModal({ kindKey, outstanding, onClose, onSubmit, pending }: { kindKey: string; outstanding: number; onClose: () => void; onSubmit: (b: any) => void; pending: boolean }) {
  const [form, setForm] = useState({ amount: outstanding, payment_date: todayIso(), method: 'bank_transfer', reference: '' });
  return (
    <Modal
      open
      onClose={onClose}
      title={kindKey === 'invoices' ? 'Register customer receipt' : 'Register supplier payment'}
      footer={
        <>
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={pending || form.amount <= 0} onClick={() => onSubmit(form)}>
            {pending ? 'Posting…' : 'Post payment'}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <label className="label">Amount (outstanding {money(outstanding)})</label>
          <input type="number" step="0.01" className="input tabular-nums" value={form.amount} max={outstanding} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} />
        </div>
        <div>
          <label className="label">Date</label>
          <input type="date" className="input" value={form.payment_date} onChange={(e) => setForm({ ...form, payment_date: e.target.value })} />
        </div>
        <div>
          <label className="label">Method</label>
          <select className="input" value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
            {['bank_transfer', 'cash', 'card', 'cheque', 'online'].map((m) => (
              <option key={m} value={m}>{humanize(m)}</option>
            ))}
          </select>
        </div>
        <div className="col-span-2">
          <label className="label">Reference</label>
          <input className="input" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
        </div>
      </div>
    </Modal>
  );
}
