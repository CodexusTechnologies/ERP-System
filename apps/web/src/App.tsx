import { useMutation } from '@tanstack/react-query';
import { Columns3 } from 'lucide-react';
import { Link, Route, Routes, useParams } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ResourcePage } from './components/ResourcePage';
import { Empty, useToast } from './components/ui';
import { post } from './lib/api';
import { useSession } from './lib/session';
import { AuditLog, Settings } from './pages/Admin';
import { Dashboard } from './pages/Dashboard';
import { DOC_KINDS, DocumentPage } from './pages/DocumentPage';
import { JournalDetail, JournalNew } from './pages/Journal';
import { BomEditor, BomList, WorkOrderActions } from './pages/Manufacturing';
import { PayrollDetail, PayrollList } from './pages/Payroll';
import { Pipeline } from './pages/Pipeline';
import { ProjectBoard } from './pages/ProjectBoard';
import { Reports } from './pages/Reports';
import { SearchPage } from './pages/Search';
import { StockLevels } from './pages/StockLevels';

function LeaveActions({ row, done }: { row: any; done: () => void }) {
  const toast = useToast();
  const act = useMutation({
    mutationFn: (a: string) => post(`/leave-requests/${row.id}/${a}`),
    onSuccess: () => {
      toast('success', 'Leave request updated');
      done();
    },
    onError: (e: Error) => toast('error', e.message),
  });
  if (row.status !== 'pending') return null;
  return (
    <>
      <button type="button" className="btn-danger" onClick={() => act.mutate('reject')}>Reject</button>
      <button type="button" className="btn-secondary" onClick={() => act.mutate('approve')}>Approve</button>
    </>
  );
}

const SUBTITLES: Record<string, string> = {
  customers: 'Everyone you sell to, with live outstanding balances.',
  suppliers: 'Vendors and service providers, with what you owe each of them.',
  products: 'Goods, raw materials and services with pricing and live stock on hand.',
  'product-categories': 'Group products for reporting and pricing.',
  warehouses: 'Stock locations.',
  'stock-movements': 'Immutable ledger of every stock receipt, delivery, transfer and adjustment.',
  accounts: 'Your general ledger structure with real-time balances.',
  payments: 'Customer receipts and supplier payments.',
  employees: 'Your people, their roles and compensation.',
  departments: 'Organisational structure and headcount.',
  'leave-requests': 'Time-off requests and approvals.',
  tasks: 'Work items across all projects.',
  activities: 'Calls, emails and meetings scheduled against deals.',
  users: 'Who can sign in and what they can do.',
};

function GenericResource() {
  const { entity = '' } = useParams();
  const { entities } = useSession();
  if (!entities[entity]) return <Empty title="Page not found" hint="This page does not exist or you do not have access to it." />;
  return <ResourcePage key={entity} entity={entity} subtitle={SUBTITLES[entity]} />;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="reports" element={<Reports />} />
        <Route path="crm/pipeline" element={<Pipeline />} />
        <Route path="inventory/stock" element={<StockLevels />} />
        <Route
          path="deals"
          element={
            <ResourcePage
              entity="deals"
              subtitle="Opportunities from first contact to signed contract."
              headerActions={
                <Link to="/crm/pipeline" className="btn-secondary">
                  <Columns3 className="h-4 w-4" /> Board view
                </Link>
              }
            />
          }
        />
        {Object.entries(DOC_KINDS).map(([key, kind]) => [
          <Route
            key={key}
            path={key}
            element={<ResourcePage key={key} entity={key} subtitle={`${kind.title} from draft to completion.`} rowLink={(r) => `/${key}/${r.id}`} createLink={`/${key}/new`} />}
          />,
          <Route key={`${key}-doc`} path={`${key}/:id`} element={<DocumentPage key={key} kind={key} />} />,
        ])}
        <Route path="journal-entries" element={<ResourcePage entity="journal-entries" subtitle="Every posting to the general ledger — automatic and manual." rowLink={(r) => `/journal-entries/${r.id}`} createLink="/journal-entries/new" />} />
        <Route path="journal-entries/new" element={<JournalNew />} />
        <Route path="journal-entries/:id" element={<JournalDetail />} />
        <Route path="payroll-runs" element={<PayrollList />} />
        <Route path="payroll-runs/:id" element={<PayrollDetail />} />
        <Route path="boms" element={<BomList />} />
        <Route path="boms/:id" element={<BomEditor />} />
        <Route path="work-orders" element={<ResourcePage entity="work-orders" subtitle="Production runs that consume components and output finished goods." drawerActions={(row, done) => <WorkOrderActions row={row} done={done} />} />} />
        <Route path="leave-requests" element={<ResourcePage entity="leave-requests" subtitle={SUBTITLES['leave-requests']} drawerActions={(row, done) => <LeaveActions row={row} done={done} />} />} />
        <Route path="projects" element={<ResourcePage entity="projects" subtitle="Client and internal projects with budgets and progress." rowLink={(r) => `/projects/${r.id}`} />} />
        <Route path="projects/:id" element={<ProjectBoard />} />
        <Route
          path="users"
          element={
            <ResourcePage
              entity="users"
              subtitle={SUBTITLES.users}
              forceWritable
              extraFields={[{ name: 'password', label: 'Password (leave blank to keep)', type: 'string' }]}
            />
          }
        />
        <Route path="settings" element={<Settings />} />
        <Route path="audit-log" element={<AuditLog />} />
        <Route path=":entity" element={<GenericResource />} />
        <Route path="*" element={<Empty title="Page not found" />} />
      </Route>
    </Routes>
  );
}
