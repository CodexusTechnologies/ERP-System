import clsx from 'clsx';
import { ChevronDown, LogOut, Menu, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { NAV } from '../lib/nav';
import { useSession } from '../lib/session';

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { can } = useSession();
  const { pathname } = useLocation();
  const sections = NAV.filter((s) => !s.module || can(s.module));
  const activeSection = sections.find((s) => s.items?.some((i) => pathname === i.to || pathname.startsWith(i.to + '/')))?.label;
  const [open, setOpen] = useState<Record<string, boolean>>({});
  useEffect(() => {
    if (activeSection) setOpen((o) => ({ ...o, [activeSection]: true }));
  }, [activeSection]);

  return (
    <aside className="flex h-full w-64 flex-col bg-gradient-to-b from-navy-950 via-navy-900 to-navy-950 text-slate-300">
      <div className="flex h-16 items-center gap-2 border-b border-white/5 px-5">
        <img src="/logo-dark.png" alt="Codexus Technologies" className="h-8 w-auto" />
      </div>
      <div className="px-5 pb-2 pt-4 text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-brand/70">Codexus ERP</div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-6">
        {sections.map((s) => {
          const Icon = s.icon;
          if (s.to) {
            return (
              <NavLink
                key={s.label}
                to={s.to}
                end
                onClick={onNavigate}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    isActive ? 'bg-white/10 text-white shadow-[inset_3px_0_0_#01ffff]' : 'hover:bg-white/5 hover:text-white',
                  )
                }
              >
                <Icon className="h-[18px] w-[18px]" /> {s.label}
              </NavLink>
            );
          }
          const isOpen = open[s.label];
          return (
            <div key={s.label}>
              <button
                onClick={() => setOpen((o) => ({ ...o, [s.label]: !o[s.label] }))}
                className={clsx(
                  'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-white/5 hover:text-white',
                  activeSection === s.label && 'text-white',
                )}
              >
                <Icon className="h-[18px] w-[18px]" />
                <span className="flex-1 text-left">{s.label}</span>
                <ChevronDown className={clsx('h-4 w-4 opacity-50 transition-transform', isOpen && 'rotate-180')} />
              </button>
              {isOpen && (
                <div className="mb-1 ml-[22px] mt-0.5 space-y-0.5 border-l border-white/10 pl-3">
                  {s.items!.map((i) => (
                    <NavLink
                      key={i.to}
                      to={i.to}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        clsx(
                          'block rounded-md px-3 py-1.5 text-[13px] transition-colors',
                          isActive ? 'bg-white/10 font-medium text-cyan-brand' : 'text-slate-400 hover:text-white',
                        )
                      }
                    >
                      {i.label}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>
      <div className="border-t border-white/5 px-5 py-3 text-[11px] text-slate-500">© {new Date().getFullYear()} Codexus Technologies</div>
    </aside>
  );
}

export function Layout() {
  const { user, company, logout } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const initials = user.name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('');

  return (
    <div className="flex h-full">
      <div className="hidden lg:block print:!hidden">
        <Sidebar />
      </div>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <div className="relative h-full w-64">
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="print:hidden flex h-16 shrink-0 items-center gap-4 border-b border-line bg-white px-4 lg:px-8">
          <button className="btn-ghost p-2 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <img src="/logo-light.png" alt="Codexus" className="h-7 w-auto md:hidden" />
          <form
            className="relative hidden max-w-md flex-1 md:block"
            onSubmit={(e) => {
              e.preventDefault();
              if (q.trim()) navigate(`/search?q=${encodeURIComponent(q.trim())}`);
            }}
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input className="input pl-9" placeholder="Search customers, products, orders, invoices…" value={q} onChange={(e) => setQ(e.target.value)} />
          </form>
          <div className="ml-auto flex items-center gap-4">
            <div className="hidden text-right sm:block">
              <div className="text-sm font-medium">{company.name}</div>
              <div className="text-xs capitalize text-muted">
                {user.name} · {user.role}
              </div>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-navy-700 text-sm font-semibold text-white ring-2 ring-cyan-brand/60">
              {initials}
            </div>
            <button className="btn-ghost p-2" title="Sign out" onClick={logout}>
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto px-4 py-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-[1400px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
