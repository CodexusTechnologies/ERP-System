import clsx from 'clsx';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { date, humanize, money, num } from '../lib/format';
import type { Field } from '../lib/session';
import { Badge, Empty, Spinner, StatusBadge } from './ui';

export interface Column<T = any> {
  key: string;
  label: string;
  render?: (row: T) => ReactNode;
  align?: 'left' | 'right' | 'center';
  sortable?: boolean;
}

const STATUSY = new Set(['status', 'stage', 'priority', 'direction']);

/** Render a record value according to its field metadata. */
export function renderValue(field: Field, row: any): ReactNode {
  const v = row[field.name];
  if (field.type === 'ref') return row[`${field.name}_label`] ?? <span className="text-slate-400">—</span>;
  if (v === null || v === undefined || v === '') return <span className="text-slate-400">—</span>;
  switch (field.type) {
    case 'money':
      return <span className="tabular-nums">{money(v)}</span>;
    case 'number':
      return <span className="tabular-nums">{num(v, 3)}</span>;
    case 'integer':
      return field.name === 'progress' || field.name === 'probability' ? <Progress value={v} /> : <span className="tabular-nums">{num(v)}</span>;
    case 'date':
      return date(v);
    case 'boolean':
      return v ? <Badge tone="green">Yes</Badge> : <Badge tone="gray">No</Badge>;
    case 'enum':
      return STATUSY.has(field.name) ? <StatusBadge value={v} /> : humanize(v);
    default:
      return <span className="block max-w-[320px] truncate">{String(v)}</span>;
  }
}

export function Progress({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-gradient-to-r from-navy-700 to-cyan-600" style={{ width: `${Math.min(100, value)}%` }} />
      </div>
      <span className="text-xs tabular-nums text-muted">{value}%</span>
    </div>
  );
}

export function DataTable<T = any>({
  columns,
  rows,
  loading,
  onRowClick,
  sort,
  order,
  onSort,
  page,
  pageSize,
  total,
  onPage,
  empty,
  footer,
}: {
  columns: Column<T>[];
  rows: T[];
  loading?: boolean;
  onRowClick?: (row: T) => void;
  sort?: string;
  order?: 'asc' | 'desc';
  onSort?: (key: string) => void;
  page?: number;
  pageSize?: number;
  total?: number;
  onPage?: (p: number) => void;
  empty?: ReactNode;
  footer?: ReactNode;
}) {
  const pages = total && pageSize ? Math.max(1, Math.ceil(total / pageSize)) : 1;
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-line">
          <thead className="bg-canvas/70">
            <tr>
              {columns.map((c) => (
                <th
                  key={c.key}
                  className={clsx('th', c.align === 'right' && 'text-right', c.sortable !== false && onSort && 'cursor-pointer select-none hover:text-ink')}
                  onClick={() => c.sortable !== false && onSort?.(c.key)}
                >
                  <span className={clsx('inline-flex items-center gap-1', c.align === 'right' && 'flex-row-reverse')}>
                    {c.label}
                    {sort === c.key && (order === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line bg-white">
            {rows.map((row) => (
              <tr
                key={(row as any).id}
                onClick={() => onRowClick?.(row)}
                className={clsx('transition-colors', onRowClick && 'cursor-pointer hover:bg-navy-50/60')}
              >
                {columns.map((c) => (
                  <td key={c.key} className={clsx('td', c.align === 'right' && 'text-right')}>
                    {c.render ? c.render(row) : String((row as any)[c.key] ?? '—')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {footer}
        </table>
      </div>
      {loading && (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      )}
      {!loading && rows.length === 0 && (empty ?? <Empty title="Nothing here yet" hint="Records you create will appear in this list." />)}
      {onPage && total !== undefined && total > 0 && (
        <div className="flex items-center justify-between border-t border-line bg-white px-4 py-3 text-sm text-muted">
          <div>
            Showing <span className="font-medium text-ink">{(page! - 1) * pageSize! + 1}</span>–
            <span className="font-medium text-ink">{Math.min(page! * pageSize!, total)}</span> of <span className="font-medium text-ink">{num(total)}</span>
          </div>
          <div className="flex items-center gap-1">
            <button className="btn-ghost p-1.5" disabled={page! <= 1} onClick={() => onPage(page! - 1)} aria-label="Previous page">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-2 tabular-nums">
              {page} / {pages}
            </span>
            <button className="btn-ghost p-1.5" disabled={page! >= pages} onClick={() => onPage(page! + 1)} aria-label="Next page">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
