import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, type ReactNode } from 'react';
import { api, auth, post } from './api';
import { setCurrency } from './format';

export type Module = 'crm' | 'sales' | 'purchasing' | 'inventory' | 'finance' | 'hr' | 'projects' | 'manufacturing' | 'admin';

export interface Field {
  name: string;
  label: string;
  type: 'string' | 'text' | 'email' | 'number' | 'integer' | 'money' | 'boolean' | 'date' | 'enum' | 'ref';
  required?: boolean;
  options?: string[];
  ref?: string;
  default?: unknown;
  list?: boolean;
  readonly?: boolean;
  sequence?: string;
  min?: number;
  max?: number;
}

export interface EntityMeta {
  key: string;
  module: Module;
  label: string;
  singular: string;
  immutable: boolean;
  readonlyEntity: boolean;
  dateField: string | null;
  fields: Field[];
}

export interface Session {
  user: { id: number; name: string; email: string; role: string };
  permissions: Record<Module, { read: boolean; write: boolean }>;
  entities: Record<string, EntityMeta>;
  company: { name: string; currency: string; default_tax_rate: number } & Record<string, any>;
  can: (m: Module, mode?: 'read' | 'write') => boolean;
  logout: () => void;
}

const Ctx = createContext<Session | null>(null);

export function useSession() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSession outside provider');
  return s;
}

export async function login(email: string, password: string) {
  const res = await post<{ token: string }>('/auth/login', { email, password });
  auth.set(res.token);
}

export function SessionProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const qc = useQueryClient();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['session'],
    enabled: !!auth.token,
    staleTime: Infinity,
    queryFn: async () => {
      const [me, meta, company] = await Promise.all([api('/auth/me'), api('/meta'), api('/settings')]);
      setCurrency(company?.currency);
      return { me, meta, company };
    },
  });
  if (!auth.token || isError) {
    window.location.replace('/login');
    return null;
  }
  if (isLoading || !data) return <>{fallback}</>;
  const session: Session = {
    user: data.me,
    permissions: data.me.permissions,
    entities: Object.fromEntries(data.meta.entities.map((e: EntityMeta) => [e.key, e])),
    company: data.company,
    can: (m, mode = 'read') => !!data.me.permissions[m]?.[mode],
    logout: () => {
      auth.set(null);
      qc.clear();
      window.location.assign('/login');
    },
  };
  return <Ctx.Provider value={session}>{children}</Ctx.Provider>;
}
