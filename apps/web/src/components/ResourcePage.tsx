import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, del, post, put, type Paged } from '../lib/api';
import { humanize } from '../lib/format';
import { useSession, type EntityMeta, type Field } from '../lib/session';
import { DataTable, renderValue, type Column } from './DataTable';
import { FieldInput } from './fields';
import { Drawer, PageHeader, useToast } from './ui';

export interface ResourcePageProps {
  entity: string;
  subtitle?: ReactNode;
  /** Navigate to a dedicated page instead of opening the edit drawer. */
  rowLink?: (row: any) => string;
  createLink?: string;
  /** Extra buttons shown in the edit drawer footer (e.g. approve / complete). */
  drawerActions?: (row: any, done: () => void) => ReactNode;
  headerActions?: ReactNode;
  /** Extra form fields not described by metadata (e.g. password). */
  extraFields?: Field[];
  /** Column keys to hide. */
  hideColumns?: string[];
  createLabel?: string;
  /** The entity is read-only generically but has custom create/update endpoints (e.g. users). */
  forceWritable?: boolean;
}

const FILTER_FIELDS = ['status', 'stage', 'type', 'direction', 'leave_type', 'role', 'priority'];

export function useEntity(key: string): EntityMeta {
  const { entities } = useSession();
  const e = entities[key];
  if (!e) throw new Error(`Unknown entity ${key}`);
  return e;
}

export function toCsv(fields: Field[], rows: any[]) {
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = fields.map((f) => esc(f.label)).join(',');
  const body = rows.map((r) => fields.map((f) => esc(f.type === 'ref' ? r[`${f.name}_label`] : r[f.name])).join(','));
  return [head, ...body].join('\n');
}

export function ResourcePage({ entity, subtitle, rowLink, createLink, drawerActions, headerActions, extraFields = [], hideColumns = [], createLabel, forceWritable }: ResourcePageProps) {
  const meta = useEntity(entity);
  const { can } = useSession();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [sort, setSort] = useState<string | undefined>();
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');
  const filterField = meta.fields.find((f) => f.type === 'enum' && FILTER_FIELDS.includes(f.name));
  const filterValue = filterField ? (params.get(filterField.name) ?? '') : '';
  const [editing, setEditing] = useState<any | null>(null);
  const writable = can(meta.module, 'write') && (!meta.readonlyEntity || !!forceWritable);
  const pageSize = 25;

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 250);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => setPage(1), [debounced, filterValue, entity]);

  const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (debounced) qs.set('search', debounced);
  if (sort) {
    qs.set('sort', sort);
    qs.set('order', order);
  }
  if (filterField && filterValue) qs.set(filterField.name, filterValue);

  const { data, isLoading } = useQuery({
    queryKey: [entity, 'list', qs.toString()],
    queryFn: () => api<Paged>(`/${entity}?${qs}`),
    placeholderData: (prev) => prev,
  });

  const listFields = meta.fields.filter((f) => f.list && !hideColumns.includes(f.name));
  const columns: Column[] = listFields.map((f) => ({
    key: f.name,
    label: f.label,
    align: ['money', 'number', 'integer'].includes(f.type) && f.name !== 'progress' && f.name !== 'probability' ? 'right' : 'left',
    render: (row) =>
      f === listFields[0] ? <span className="font-medium text-navy-700">{renderValue(f, row)}</span> : renderValue(f, row),
  }));

  const formFields = useMemo(() => [...meta.fields.filter((f) => !f.readonly), ...extraFields], [meta, extraFields]);

  const save = useMutation({
    mutationFn: (values: any) => (values.id ? put(`/${entity}/${values.id}`, strip(values, formFields, extraFields)) : post(`/${entity}`, strip(values, formFields, extraFields))),
    onSuccess: (_d, values) => {
      toast('success', `${meta.singular} ${values.id ? 'updated' : 'created'}`);
      qc.invalidateQueries({ queryKey: [entity] });
      qc.invalidateQueries({ queryKey: ['options', entity] });
      setEditing(null);
    },
    onError: (e: Error) => toast('error', e.message),
  });

  const remove = useMutation({
    mutationFn: (id: number) => del(`/${entity}/${id}`),
    onSuccess: () => {
      toast('success', `${meta.singular} deleted`);
      qc.invalidateQueries({ queryKey: [entity] });
      setEditing(null);
    },
    onError: (e: Error) => toast('error', e.message),
  });

  const openNew = () => {
    if (createLink) return navigate(createLink);
    setEditing(Object.fromEntries(formFields.filter((f) => f.default !== undefined).map((f) => [f.name, f.default])));
  };

  const exportCsv = async () => {
    const all = await api<Paged>(`/${entity}?${new URLSearchParams({ ...Object.fromEntries(qs), page: '1', pageSize: '500' })}`);
    const blob = new Blob([toCsv(meta.fields, all.data)], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${entity}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const canCreate = writable || (can(meta.module, 'write') && !!createLink);

  return (
    <div>
      <PageHeader
        eyebrow={humanize(meta.module === 'hr' ? 'Human resources' : meta.module)}
        title={meta.label}
        subtitle={subtitle}
        actions={
          <>
            {headerActions}
            <button className="btn-secondary" onClick={exportCsv}>
              <Download className="h-4 w-4" /> Export
            </button>
            {canCreate && (
              <button className="btn-primary" onClick={openNew}>
                <Plus className="h-4 w-4" /> {createLabel ?? `New ${meta.singular.toLowerCase()}`}
              </button>
            )}
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder={`Search ${meta.label.toLowerCase()}…`} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {filterField && (
          <div className="flex flex-wrap gap-1.5">
            {['', ...filterField.options!].map((o) => (
              <button
                key={o}
                onClick={() => {
                  const p = new URLSearchParams(params);
                  if (o) p.set(filterField.name, o);
                  else p.delete(filterField.name);
                  setParams(p, { replace: true });
                }}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  filterValue === o ? 'bg-navy-700 text-white' : 'bg-white text-muted ring-1 ring-line hover:text-ink'
                }`}
              >
                {o ? humanize(o) : 'All'}
              </button>
            ))}
          </div>
        )}
      </div>
      <DataTable
        columns={columns}
        rows={data?.data ?? []}
        loading={isLoading}
        page={page}
        pageSize={pageSize}
        total={data?.total}
        onPage={setPage}
        sort={sort}
        order={order}
        onSort={(k) => {
          if (sort === k) setOrder(order === 'asc' ? 'desc' : 'asc');
          else {
            setSort(k);
            setOrder('asc');
          }
        }}
        onRowClick={(row) => (rowLink ? navigate(rowLink(row)) : setEditing(row))}
      />

      <Drawer
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? `${meta.singular}${editing.number || editing.code ? ` ${editing.number ?? editing.code}` : ''}` : `New ${meta.singular.toLowerCase()}`}
        footer={
          editing && (
            <>
              {editing.id && writable && !meta.immutable && (
                <button
                  className="btn-danger mr-auto"
                  onClick={() => window.confirm(`Delete this ${meta.singular.toLowerCase()}?`) && remove.mutate(editing.id)}
                >
                  <Trash2 className="h-4 w-4" /> Delete
                </button>
              )}
              {editing.id && drawerActions?.(editing, () => {
                qc.invalidateQueries({ queryKey: [entity] });
                setEditing(null);
              })}
              <button className="btn-secondary" onClick={() => setEditing(null)}>
                {writable && !(editing.id && meta.immutable) ? 'Cancel' : 'Close'}
              </button>
              {writable && !(editing.id && meta.immutable) && (
                <button className="btn-primary" form="entity-form" disabled={save.isPending}>
                  {save.isPending ? 'Saving…' : 'Save'}
                </button>
              )}
            </>
          )
        }
      >
        {editing && (
          <form
            id="entity-form"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate(editing);
            }}
          >
            <fieldset disabled={!writable || (editing.id && meta.immutable)} className="contents">
              {formFields.map((f) => (
                <div key={f.name} className={f.type === 'text' ? 'sm:col-span-2' : ''}>
                  {f.type !== 'boolean' && (
                    <label className="label">
                      {f.label}
                      {f.required && !f.sequence && <span className="text-red-500"> *</span>}
                    </label>
                  )}
                  <FieldInput field={f} value={editing[f.name]} onChange={(v) => setEditing({ ...editing, [f.name]: v })} />
                </div>
              ))}
            </fieldset>
            {editing.id && meta.fields.some((f) => f.readonly) && (
              <div className="mt-2 grid grid-cols-2 gap-3 rounded-lg bg-canvas p-4 sm:col-span-2">
                {meta.fields
                  .filter((f) => f.readonly)
                  .map((f) => (
                    <div key={f.name}>
                      <div className="text-xs text-muted">{f.label}</div>
                      <div className="text-sm font-medium">{renderValue(f, editing)}</div>
                    </div>
                  ))}
              </div>
            )}
          </form>
        )}
      </Drawer>
    </div>
  );
}

function strip(values: any, fields: Field[], extra: Field[]) {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const v = values[f.name];
    if (v === undefined) continue;
    if (extra.includes(f) && (v === '' || v === null)) continue; // e.g. leave password unchanged
    out[f.name] = v;
  }
  return out;
}
