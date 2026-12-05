import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { humanize } from '../lib/format';
import type { Field } from '../lib/session';

/** Best human label for any record. */
export function recordLabel(row: any): string {
  if (!row) return '';
  if (row.number) return row.number;
  if (row.sku) return `${row.sku} · ${row.name}`;
  if (row.first_name) return `${row.first_name} ${row.last_name}`;
  if (row.code && row.name) return `${row.code} · ${row.name}`;
  return row.name ?? row.title ?? row.subject ?? `#${row.id}`;
}

export function useOptions(entityKey: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['options', entityKey],
    enabled: !!entityKey && enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const path = entityKey === 'users' ? '/directory/users' : `/${entityKey}?pageSize=500&sort=id&order=asc`;
      try {
        return (await api(path)).data as any[];
      } catch {
        return [] as any[];
      }
    },
  });
}

export function RefSelect({ entity, value, onChange, required, disabled, placeholder, filter }: {
  entity: string;
  value: any;
  onChange: (v: number | null) => void;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  filter?: (row: any) => boolean;
}) {
  const { data = [], isLoading } = useOptions(entity);
  const rows = filter ? data.filter(filter) : data;
  return (
    <select
      className="input"
      value={value ?? ''}
      required={required}
      disabled={disabled || isLoading}
      onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
    >
      <option value="">{isLoading ? 'Loading…' : (placeholder ?? '— Select —')}</option>
      {rows.map((r) => (
        <option key={r.id} value={r.id}>
          {recordLabel(r)}
        </option>
      ))}
    </select>
  );
}

export function FieldInput({ field, value, onChange }: { field: Field; value: any; onChange: (v: any) => void }) {
  switch (field.type) {
    case 'text':
      return <textarea className="input min-h-[88px]" value={value ?? ''} onChange={(e) => onChange(e.target.value)} required={field.required} />;
    case 'boolean':
      return (
        <label className="mt-1 inline-flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-navy-700" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
          {field.label}
        </label>
      );
    case 'enum':
      return (
        <select className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} required={field.required}>
          {!field.required && <option value="">—</option>}
          {field.options!.map((o) => (
            <option key={o} value={o}>
              {humanize(o)}
            </option>
          ))}
        </select>
      );
    case 'ref':
      return <RefSelect entity={field.ref!} value={value} onChange={onChange} required={field.required} />;
    case 'date':
      return <input type="date" className="input" value={value ? String(value).slice(0, 10) : ''} onChange={(e) => onChange(e.target.value)} required={field.required} />;
    case 'number':
    case 'money':
    case 'integer':
      return (
        <input
          type="number"
          className="input tabular-nums"
          step={field.type === 'integer' ? 1 : field.type === 'money' ? 0.01 : 'any'}
          min={field.min}
          max={field.max}
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
          required={field.required}
        />
      );
    default:
      return (
        <input
          type={field.type === 'email' ? 'email' : 'text'}
          className="input"
          value={value ?? ''}
          placeholder={field.sequence ? 'Auto-generated if left blank' : undefined}
          onChange={(e) => onChange(e.target.value)}
          required={field.required && !field.sequence}
        />
      );
  }
}
