import { ArrowRight, BarChart3, Boxes, Landmark, ShieldCheck, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { auth } from '../lib/api';
import { login } from '../lib/session';

const DEMO_ACCOUNTS = [
  ['admin', 'Administrator'],
  ['manager', 'Manager'],
  ['accountant', 'Accountant'],
  ['sales', 'Sales'],
  ['warehouse', 'Warehouse'],
  ['hr', 'HR'],
];

const HIGHLIGHTS = [
  { icon: Landmark, text: 'Double-entry accounting that posts itself' },
  { icon: Boxes, text: 'Real-time stock across every warehouse' },
  { icon: Users, text: 'People, payroll and leave in one place' },
  { icon: BarChart3, text: 'Live dashboards and financial statements' },
];

export function Login() {
  const [email, setEmail] = useState('admin@example.com');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  if (auth.token) window.location.replace('/');

  const submit = async (e?: FormEvent, creds?: [string, string]) => {
    e?.preventDefault();
    setLoading(true);
    setError('');
    try {
      await login(creds?.[0] ?? email, creds?.[1] ?? password);
      window.location.replace('/');
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-full lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden overflow-hidden bg-navy-950 lg:flex lg:flex-col lg:justify-between lg:p-14">
        <div className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-navy-700/60 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-48 -left-24 h-[420px] w-[420px] rounded-full bg-cyan-brand/15 blur-3xl" />
        <img src="/logo-dark.png" alt="Codexus Technologies" className="relative h-12 w-auto self-start" />
        <div className="relative max-w-lg">
          <div className="mb-4 text-xs font-semibold uppercase tracking-[0.25em] text-cyan-brand">Codexus ERP</div>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight text-white">
            Run your entire business from one intelligent platform.
          </h1>
          <p className="mt-4 text-base text-slate-300">Finance, sales, purchasing, inventory, manufacturing, HR, CRM and projects — connected end to end.</p>
          <ul className="mt-10 space-y-4">
            {HIGHLIGHTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm text-slate-200">
                <span className="rounded-lg bg-white/5 p-2 text-cyan-brand ring-1 ring-white/10">
                  <Icon className="h-4 w-4" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4" /> Role-based access · Full audit trail · Encrypted sessions
        </div>
      </div>

      <div className="flex items-center justify-center bg-white px-6 py-12">
        <div className="w-full max-w-sm">
          <img src="/logo-light.png" alt="Codexus Technologies" className="mb-10 h-10 w-auto lg:hidden" />
          <h2 className="text-2xl font-semibold tracking-tight">Sign in</h2>
          <p className="mt-1 text-sm text-muted">Welcome back. Enter your credentials to continue.</p>
          <form className="mt-8 space-y-4" onSubmit={submit}>
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input id="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" />
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <input id="password" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
            </div>
            {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
            <button className="btn-primary w-full py-2.5" disabled={loading}>
              {loading ? 'Signing in…' : 'Sign in'} <ArrowRight className="h-4 w-4" />
            </button>
          </form>
          <div className="mt-10">
            <div className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">Explore the demo as</div>
            <div className="flex flex-wrap gap-2">
              {DEMO_ACCOUNTS.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => submit(undefined, [`${key}@example.com`, 'Demo@12345'])}
                  className="rounded-full border border-line px-3 py-1 text-xs font-medium text-muted transition hover:border-navy-500 hover:text-navy-700"
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-400">Demo password: Demo@12345 — remove demo accounts before going live.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
