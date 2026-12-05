let currency = 'USD';
export const setCurrency = (c: string) => {
  currency = c || 'USD';
};

export const money = (n: number | null | undefined, opts: { compact?: boolean } = {}) =>
  new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    notation: opts.compact ? 'compact' : 'standard',
    maximumFractionDigits: opts.compact ? 1 : 2,
    minimumFractionDigits: opts.compact ? 0 : 2,
  }).format(Number(n ?? 0));

export const num = (n: number | null | undefined, digits = 0) =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: digits }).format(Number(n ?? 0));

export const date = (v: string | null | undefined) => {
  if (!v) return '—';
  const d = new Date(v.length === 10 ? v + 'T00:00:00' : v);
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

export const relative = (v: string) => {
  const diff = (Date.now() - new Date(v).getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
};

export const humanize = (s: string | null | undefined) =>
  s ? s.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : '—';

export const todayIso = () => new Date().toISOString().slice(0, 10);
