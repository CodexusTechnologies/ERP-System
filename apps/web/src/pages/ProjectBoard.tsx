import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { ArrowLeft, Clock } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Progress } from '../components/DataTable';
import { Kpi, Loading, PageHeader, StatusBadge, useToast } from '../components/ui';
import { api, put } from '../lib/api';
import { date, humanize, money, num } from '../lib/format';
import { useSession } from '../lib/session';

const COLS = ['todo', 'in_progress', 'review', 'done'] as const;

export function ProjectBoard() {
  const { id } = useParams();
  const qc = useQueryClient();
  const toast = useToast();
  const { can } = useSession();
  const [drag, setDrag] = useState<number | null>(null);
  const { data, isLoading } = useQuery({ queryKey: ['projects', 'overview', id], queryFn: () => api(`/projects/${id}/overview`) });
  const move = useMutation({
    mutationFn: ({ taskId, status }: { taskId: number; status: string }) => put(`/tasks/${taskId}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects'] }),
    onError: (e: Error) => toast('error', e.message),
  });
  if (isLoading) return <Loading />;
  const { project, tasks, hours } = data;
  const done = tasks.filter((t: any) => t.status === 'done').length;

  return (
    <div>
      <Link to="/projects" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Projects
      </Link>
      <PageHeader
        eyebrow={project.code}
        title={
          <span className="flex items-center gap-3">
            {project.name} <StatusBadge value={project.status} />
          </span>
        }
        subtitle={`${project.customer_id_label ?? 'Internal'} · Managed by ${project.manager_id_label ?? '—'} · ${date(project.start_date)} – ${date(project.end_date)}`}
      />
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Progress" value={<Progress value={tasks.length ? Math.round((done / tasks.length) * 100) : 0} />} hint={`${done} of ${tasks.length} tasks done`} />
        <Kpi label="Budget" value={money(project.budget)} tone="cyan" />
        <Kpi label="Hours logged" value={num(hours.logged, 1)} hint={`${num(hours.estimated, 1)} estimated`} icon={<Clock className="h-4 w-4" />} tone="amber" />
        <Kpi label="Open tasks" value={num(tasks.length - done)} tone="green" />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLS.map((col) => {
          const items = tasks.filter((t: any) => t.status === col);
          return (
            <div
              key={col}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                const t = tasks.find((x: any) => x.id === drag);
                if (t && t.status !== col) move.mutate({ taskId: t.id, status: col });
              }}
              className="min-h-[300px] rounded-xl border border-line bg-white/60 p-3"
            >
              <div className="mb-3 flex items-center justify-between px-1 text-sm font-semibold">
                {humanize(col)} <span className="rounded-full bg-slate-100 px-2 text-xs text-muted">{items.length}</span>
              </div>
              <div className="space-y-2.5">
                {items.map((t: any) => (
                  <div
                    key={t.id}
                    draggable={can('projects', 'write')}
                    onDragStart={() => setDrag(t.id)}
                    className={clsx('cursor-grab rounded-lg border border-line bg-white p-3 shadow-sm hover:shadow-md', t.status === 'done' && 'opacity-75')}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className={clsx('text-sm font-medium', t.status === 'done' && 'line-through decoration-slate-300')}>{t.title}</div>
                      <StatusBadge value={t.priority} />
                    </div>
                    <div className="mt-2 flex justify-between text-xs text-muted">
                      <span>{t.assignee_name ?? 'Unassigned'}</span>
                      <span>{date(t.due_date)}</span>
                    </div>
                    <div className="mt-1 text-[11px] text-muted">
                      {num(t.logged_hours, 1)} / {num(t.estimated_hours, 1)} h
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
