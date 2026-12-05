import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { CalendarDays, List, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Loading, PageHeader, useToast } from '../components/ui';
import { api, put } from '../lib/api';
import { date, humanize, money } from '../lib/format';
import { useSession } from '../lib/session';

const STAGE_ACCENT: Record<string, string> = {
  new: 'bg-slate-400', qualified: 'bg-navy-500', proposal: 'bg-violet-500', negotiation: 'bg-amber-500', won: 'bg-emerald-500', lost: 'bg-red-400',
};

export function Pipeline() {
  const qc = useQueryClient();
  const toast = useToast();
  const { can } = useSession();
  const [dragging, setDragging] = useState<number | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const { data, isLoading } = useQuery({ queryKey: ['deals', 'board'], queryFn: () => api('/deals?pageSize=500&sort=value&order=desc') });

  const move = useMutation({
    mutationFn: ({ id, stage }: { id: number; stage: string }) => put(`/deals/${id}`, { stage, probability: null }),
    onMutate: async ({ id, stage }) => {
      qc.setQueryData(['deals', 'board'], (old: any) => ({ ...old, data: old.data.map((d: any) => (d.id === id ? { ...d, stage } : d)) }));
    },
    onSuccess: (_d, v) => toast('success', `Deal moved to ${humanize(v.stage)}`),
    onError: (e: Error) => toast('error', e.message),
    onSettled: () => qc.invalidateQueries({ queryKey: ['deals'] }),
  });

  if (isLoading) return <Loading />;
  const deals = data.data as any[];
  const open = deals.filter((d) => !['won', 'lost'].includes(d.stage));
  const weighted = open.reduce((s, d) => s + (d.value * d.probability) / 100, 0);

  return (
    <div>
      <PageHeader
        eyebrow="CRM"
        title="Sales pipeline"
        subtitle={`${open.length} open deals · ${money(open.reduce((s, d) => s + d.value, 0))} total · ${money(weighted)} weighted forecast`}
        actions={
          <>
            <Link to="/deals" className="btn-secondary">
              <List className="h-4 w-4" /> List view
            </Link>
            {can('crm', 'write') && (
              <Link to="/deals" className="btn-primary">
                <Plus className="h-4 w-4" /> New deal
              </Link>
            )}
          </>
        }
      />
      <div className="grid auto-cols-[minmax(210px,1fr)] grid-flow-col gap-4 overflow-x-auto pb-4">
        {[['new'], ['qualified'], ['proposal'], ['negotiation'], ['won', 'lost']].map((group) => (
          <div key={group.join()} className="flex flex-col gap-4">
            {group.map((stage) => {
              const items = deals.filter((d) => d.stage === stage);
              const closed = group.length > 1;
              return (
                <div
                  key={stage}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setOver(stage);
                  }}
                  onDragLeave={() => setOver(null)}
                  onDrop={() => {
                    setOver(null);
                    const d = deals.find((x) => x.id === dragging);
                    if (d && d.stage !== stage) move.mutate({ id: d.id, stage });
                  }}
                  className={clsx(
                    'flex flex-col rounded-xl border border-line bg-white/60 p-3 transition-colors',
                    closed ? 'min-h-[200px] flex-1' : 'min-h-[420px]',
                    over === stage && 'border-navy-500 bg-navy-50',
                  )}
                >
                  <div className="mb-3 flex items-center justify-between px-1">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <span className={clsx('h-2 w-2 rounded-full', STAGE_ACCENT[stage])} />
                      {humanize(stage)}
                      <span className="rounded-full bg-slate-100 px-2 text-xs font-medium text-muted">{items.length}</span>
                    </div>
                    <span className="text-xs font-medium tabular-nums text-muted">{money(items.reduce((s, d) => s + d.value, 0), { compact: true })}</span>
                  </div>
                  <div className="space-y-2.5">
                    {items.map((d) => (
                      <div
                        key={d.id}
                        draggable={can('crm', 'write')}
                        onDragStart={() => setDragging(d.id)}
                        onDragEnd={() => setDragging(null)}
                        className={clsx('cursor-grab rounded-lg border border-line bg-white p-3 shadow-sm transition hover:border-navy-500/40 hover:shadow-md', dragging === d.id && 'opacity-40')}
                      >
                        <div className="text-sm font-medium leading-snug">{d.title}</div>
                        <div className="mt-0.5 text-xs text-muted">{d.company_name ?? d.customer_id_label ?? '—'}</div>
                        <div className="mt-3 flex items-center justify-between">
                          <span className="text-sm font-semibold tabular-nums text-navy-700">{money(d.value, { compact: true })}</span>
                          <span className="text-xs tabular-nums text-muted">{d.probability}%</span>
                        </div>
                        {!closed && (
                          <div className="mt-2 flex items-center justify-between gap-2 whitespace-nowrap border-t border-line pt-2 text-[11px] text-muted">
                            <span className="flex items-center gap-1">
                              <CalendarDays className="h-3 w-3" /> {date(d.expected_close)}
                            </span>
                            <span className="truncate">{d.owner_id_label?.split(" ")[0]}</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
