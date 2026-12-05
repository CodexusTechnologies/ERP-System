import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Wallet } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { DataTable } from '../components/DataTable';
import { ResourcePage } from '../components/ResourcePage';
import { Kpi, Loading, Modal, PageHeader, StatusBadge, useToast } from '../components/ui';
import { api, post } from '../lib/api';
import { date, money } from '../lib/format';
import { useSession } from '../lib/session';

export function PayrollList() {
  const { can } = useSession();
  const [open, setOpen] = useState(false);
  const now = new Date();
  const first = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1)).toISOString().slice(0, 10);
  const last = new Date(Date.UTC(now.getFullYear(), now.getMonth() + 1, 0)).toISOString().slice(0, 10);
  const [period, setPeriod] = useState({ period_start: first, period_end: last });
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const run = useMutation({
    mutationFn: () => post('/payroll-runs', period),
    onSuccess: (r: any) => {
      qc.invalidateQueries({ queryKey: ['payroll-runs'] });
      toast('success', `Payroll ${r.number} generated`);
      navigate(`/payroll-runs/${r.id}`);
    },
    onError: (e: Error) => toast('error', e.message),
  });
  return (
    <>
      <ResourcePage
        entity="payroll-runs"
        subtitle="Monthly payroll with automatic payslips and ledger posting."
        rowLink={(r) => `/payroll-runs/${r.id}`}
        headerActions={
          can('hr', 'write') && (
            <button className="btn-primary" onClick={() => setOpen(true)}>
              <Wallet className="h-4 w-4" /> Run payroll
            </button>
          )
        }
      />
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Run payroll"
        footer={
          <>
            <button className="btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn-primary" onClick={() => run.mutate()} disabled={run.isPending}>Generate payslips</button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Period start</label>
            <input type="date" className="input" value={period.period_start} onChange={(e) => setPeriod({ ...period, period_start: e.target.value })} />
          </div>
          <div>
            <label className="label">Period end</label>
            <input type="date" className="input" value={period.period_end} onChange={(e) => setPeriod({ ...period, period_end: e.target.value })} />
          </div>
        </div>
        <p className="mt-3 text-xs text-muted">A payslip is generated for every active employee from their base salary.</p>
      </Modal>
    </>
  );
}

export function PayrollDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const toast = useToast();
  const { can } = useSession();
  const { data, isLoading } = useQuery({ queryKey: ['payroll-runs', id], queryFn: () => api(`/payroll-runs/${id}`) });
  const act = useMutation({
    mutationFn: (a: string) => post(`/payroll-runs/${id}/${a}`),
    onSuccess: () => {
      toast('success', 'Payroll updated');
      qc.invalidateQueries();
    },
    onError: (e: Error) => toast('error', e.message),
  });
  if (isLoading) return <Loading />;
  return (
    <div>
      <Link to="/payroll-runs" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Payroll
      </Link>
      <PageHeader
        eyebrow="Human resources"
        title={
          <span className="flex items-center gap-3">
            Payroll {data.number} <StatusBadge value={data.status} />
          </span>
        }
        subtitle={`${date(data.period_start)} – ${date(data.period_end)} · ${data.payslips.length} employees`}
        actions={
          can('hr', 'write') && (
            <>
              {data.status === 'draft' && (
                <button className="btn-primary" onClick={() => act.mutate('approve')}>
                  <Check className="h-4 w-4" /> Approve
                </button>
              )}
              {data.status === 'approved' && (
                <button className="btn-primary" onClick={() => window.confirm('Mark as paid and post to the ledger?') && act.mutate('pay')}>
                  <Wallet className="h-4 w-4" /> Mark as paid
                </button>
              )}
            </>
          )
        }
      />
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Kpi label="Gross pay" value={money(data.total_gross)} />
        <Kpi label="Deductions & tax" value={money(data.total_deductions)} tone="amber" />
        <Kpi label="Net pay" value={money(data.total_net)} tone="green" />
      </div>
      <DataTable
        rows={data.payslips}
        columns={[
          { key: 'employee_no', label: 'Employee #', render: (r) => <span className="font-medium text-navy-700">{r.employee_no}</span> },
          { key: 'employee_name', label: 'Name' },
          { key: 'department', label: 'Department', render: (r) => r.department ?? '—' },
          { key: 'job_title', label: 'Role', render: (r) => r.job_title ?? '—' },
          { key: 'gross', label: 'Gross', align: 'right', render: (r) => money(r.gross) },
          { key: 'deductions', label: 'Contributions', align: 'right', render: (r) => money(r.deductions) },
          { key: 'tax', label: 'Tax', align: 'right', render: (r) => money(r.tax) },
          { key: 'net', label: 'Net pay', align: 'right', render: (r) => <span className="font-semibold">{money(r.net)}</span> },
        ]}
      />
    </div>
  );
}
