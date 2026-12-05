import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { DataTable } from '../components/DataTable';
import { RefSelect } from '../components/fields';
import { Loading, PageHeader, useToast } from '../components/ui';
import { api, post } from '../lib/api';
import { date, humanize, money, todayIso } from '../lib/format';

export function JournalDetail() {
  const { id } = useParams();
  const { data, isLoading } = useQuery({ queryKey: ['journal-entries', id], queryFn: () => api(`/journal-entries/${id}`) });
  if (isLoading) return <Loading />;
  const dr = data.lines.reduce((s: number, l: any) => s + l.debit, 0);
  const cr = data.lines.reduce((s: number, l: any) => s + l.credit, 0);
  return (
    <div>
      <Link to="/journal-entries" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Journal entries
      </Link>
      <PageHeader eyebrow="Finance" title={`Journal ${data.number}`} subtitle={`${date(data.entry_date)} · ${data.memo} · Source: ${humanize(data.source)}${data.source_ref ? ` (${data.source_ref})` : ''}`} />
      <DataTable
        rows={data.lines}
        columns={[
          { key: 'account', label: 'Account', render: (l) => <span className="font-medium">{l.account_code} · {l.account_name}</span> },
          { key: 'description', label: 'Description', render: (l) => l.description ?? '—' },
          { key: 'debit', label: 'Debit', align: 'right', render: (l) => (l.debit ? money(l.debit) : '') },
          { key: 'credit', label: 'Credit', align: 'right', render: (l) => (l.credit ? money(l.credit) : '') },
        ]}
        footer={
          <tfoot className="bg-canvas/70 font-semibold">
            <tr>
              <td className="td" colSpan={2}>Total</td>
              <td className="td text-right tabular-nums">{money(dr)}</td>
              <td className="td text-right tabular-nums">{money(cr)}</td>
            </tr>
          </tfoot>
        }
      />
    </div>
  );
}

export function JournalNew() {
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const [entry, setEntry] = useState({ entry_date: todayIso(), memo: '' });
  const [lines, setLines] = useState<any[]>([
    { account_id: null, debit: 0, credit: 0, description: '' },
    { account_id: null, debit: 0, credit: 0, description: '' },
  ]);
  const dr = lines.reduce((s, l) => s + (l.debit || 0), 0);
  const cr = lines.reduce((s, l) => s + (l.credit || 0), 0);
  const balanced = Math.abs(dr - cr) < 0.005 && dr > 0;
  const save = useMutation({
    mutationFn: () => post('/journal-entries', { ...entry, lines }),
    onSuccess: (r: any) => {
      toast('success', `Journal ${r.number} posted`);
      qc.invalidateQueries({ queryKey: ['journal-entries'] });
      navigate(`/journal-entries/${r.id}`);
    },
    onError: (e: Error) => toast('error', e.message),
  });
  const set = (i: number, patch: any) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  return (
    <div>
      <Link to="/journal-entries" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Journal entries
      </Link>
      <PageHeader
        eyebrow="Finance"
        title="New journal entry"
        subtitle="Debits must equal credits before the entry can be posted."
        actions={<button className="btn-primary" disabled={!balanced || !entry.memo || save.isPending} onClick={() => save.mutate()}>Post entry</button>}
      />
      <div className="card mb-6 grid grid-cols-1 gap-4 p-5 sm:grid-cols-3">
        <div>
          <label className="label">Date</label>
          <input type="date" className="input" value={entry.entry_date} onChange={(e) => setEntry({ ...entry, entry_date: e.target.value })} />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Memo *</label>
          <input className="input" value={entry.memo} onChange={(e) => setEntry({ ...entry, memo: e.target.value })} placeholder="e.g. Monthly depreciation" />
        </div>
      </div>
      <div className="card p-5">
        <div className="grid grid-cols-[1fr_1fr_130px_130px_40px] gap-3 pb-2 text-xs font-semibold uppercase tracking-wider text-muted">
          <span>Account</span>
          <span>Description</span>
          <span className="text-right">Debit</span>
          <span className="text-right">Credit</span>
          <span />
        </div>
        {lines.map((l, i) => (
          <div key={i} className="mb-2 grid grid-cols-[1fr_1fr_130px_130px_40px] gap-3">
            <RefSelect entity="accounts" value={l.account_id} onChange={(v) => set(i, { account_id: v })} />
            <input className="input" value={l.description} onChange={(e) => set(i, { description: e.target.value })} />
            <input type="number" step="0.01" min={0} className="input text-right" value={l.debit || ''} onChange={(e) => set(i, { debit: Number(e.target.value), credit: 0 })} />
            <input type="number" step="0.01" min={0} className="input text-right" value={l.credit || ''} onChange={(e) => set(i, { credit: Number(e.target.value), debit: 0 })} />
            <button className="btn-ghost p-2" disabled={lines.length <= 2} onClick={() => setLines(lines.filter((_, j) => j !== i))}>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
          <button className="btn-ghost text-navy-700" onClick={() => setLines([...lines, { account_id: null, debit: 0, credit: 0, description: '' }])}>
            <Plus className="h-4 w-4" /> Add line
          </button>
          <div className={clsx('text-sm font-medium tabular-nums', balanced ? 'text-emerald-600' : 'text-red-600')}>
            Debits {money(dr)} · Credits {money(cr)} {balanced ? '✓ Balanced' : `· Difference ${money(Math.abs(dr - cr))}`}
          </div>
        </div>
      </div>
    </div>
  );
}
