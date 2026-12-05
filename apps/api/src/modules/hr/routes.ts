import { Router } from 'express';
import { z } from 'zod';
import { guardModule } from '../../core/auth.js';
import { crudRouter, getById, listEntity, parseListParams } from '../../core/crud.js';
import { isoDate } from '../../core/documents.js';
import { ah, badRequest, notFound } from '../../core/errors.js';
import { audit, nextNumber, round2, today } from '../../core/util.js';
import { one, query, tx } from '../../db/pool.js';
import { postJournal } from '../finance/posting.js';
import { departments, employees, leaveRequests, payrollRuns } from './entities.js';

export const hrRouter = Router();

crudRouter(departments, hrRouter);
crudRouter(employees, hrRouter);
crudRouter(leaveRequests, hrRouter);

for (const [action, status] of [
  ['approve', 'approved'],
  ['reject', 'rejected'],
  ['cancel', 'cancelled'],
] as const) {
  hrRouter.post(
    `/leave-requests/:id(\\d+)/${action}`,
    guardModule('hr'),
    ah(async (req, res) => {
      const id = Number(req.params.id);
      await tx(async (c) => {
        const lr = await one<{ status: string }>('SELECT status FROM leave_requests WHERE id = $1 FOR UPDATE', [id], c);
        if (!lr) throw notFound('Leave request not found');
        if (lr.status !== 'pending') throw badRequest(`Only pending requests can be ${status}`);
        await query('UPDATE leave_requests SET status = $1, approved_by = $2, updated_at = now() WHERE id = $3', [status, req.user?.id, id], c);
        await audit(c, req.user?.id, action, 'leave-requests', id);
      });
      res.json(await getById(leaveRequests, id));
    }),
  );
}

// ----- Payroll -----------------------------------------------------------
/**
 * Simple, configurable payroll model:
 *   gross      = monthly base salary
 *   allowances = 0 by default (editable per payslip in a future release)
 *   deductions = statutory/employee contributions at EMPLOYEE_CONTRIBUTION_RATE
 *   tax        = flat withholding at TAX_RATE on gross above TAX_FREE_THRESHOLD
 * Replace `calculatePayslip` with a country-specific engine as needed.
 */
export const PAYROLL_RULES = { EMPLOYEE_CONTRIBUTION_RATE: 0.08, TAX_RATE: 0.12, TAX_FREE_THRESHOLD: 1500 };

export function calculatePayslip(baseSalary: number) {
  const gross = round2(baseSalary);
  const allowances = 0;
  const deductions = round2(gross * PAYROLL_RULES.EMPLOYEE_CONTRIBUTION_RATE);
  const tax = round2(Math.max(0, gross - PAYROLL_RULES.TAX_FREE_THRESHOLD) * PAYROLL_RULES.TAX_RATE);
  return { gross, allowances, deductions, tax, net: round2(gross + allowances - deductions - tax) };
}

hrRouter.get('/payroll-runs', guardModule('hr'), ah(async (req, res) => res.json(await listEntity(payrollRuns, parseListParams(req)))));

hrRouter.get(
  '/payroll-runs/:id(\\d+)',
  guardModule('hr'),
  ah(async (req, res) => {
    const run = await getById(payrollRuns, Number(req.params.id));
    const payslips = await query(
      `SELECT ps.*, e.employee_no, e.first_name || ' ' || e.last_name AS employee_name, e.job_title, d.name AS department
       FROM payslips ps JOIN employees e ON e.id = ps.employee_id LEFT JOIN departments d ON d.id = e.department_id
       WHERE ps.payroll_run_id = $1 ORDER BY e.employee_no`,
      [req.params.id],
    );
    res.json({ ...run, payslips });
  }),
);

/** Generate a draft payroll run with a payslip for every active employee. */
hrRouter.post(
  '/payroll-runs',
  guardModule('hr'),
  ah(async (req, res) => {
    const input = z.object({ period_start: isoDate, period_end: isoDate }).parse(req.body);
    if (input.period_end < input.period_start) throw badRequest('Period end must be after period start');
    const id = await tx(async (c) => {
      const overlap = await one(
        `SELECT number FROM payroll_runs WHERE period_start <= $2 AND period_end >= $1`,
        [input.period_start, input.period_end],
        c,
      );
      if (overlap) throw badRequest(`Payroll run ${(overlap as any).number} already covers this period`);
      const emps = await query<{ id: number; base_salary: number }>(
        "SELECT id, base_salary FROM employees WHERE status <> 'terminated' AND (hire_date IS NULL OR hire_date <= $1)",
        [input.period_end],
        c,
      );
      if (!emps.length) throw badRequest('There are no active employees to pay');
      const number = await nextNumber('payroll', c);
      const run = await one<{ id: number }>(
        'INSERT INTO payroll_runs (number, period_start, period_end, created_by) VALUES ($1,$2,$3,$4) RETURNING id',
        [number, input.period_start, input.period_end, req.user?.id],
        c,
      );
      let gross = 0,
        ded = 0,
        net = 0;
      for (const e of emps) {
        const p = calculatePayslip(e.base_salary);
        gross += p.gross + p.allowances;
        ded += p.deductions + p.tax;
        net += p.net;
        await query(
          'INSERT INTO payslips (payroll_run_id, employee_id, gross, allowances, deductions, tax, net) VALUES ($1,$2,$3,$4,$5,$6,$7)',
          [run!.id, e.id, p.gross, p.allowances, p.deductions, p.tax, p.net],
          c,
        );
      }
      await query('UPDATE payroll_runs SET total_gross = $1, total_deductions = $2, total_net = $3 WHERE id = $4', [round2(gross), round2(ded), round2(net), run!.id], c);
      await audit(c, req.user?.id, 'create', 'payroll-runs', run!.id, input);
      return run!.id;
    });
    res.status(201).json(await getById(payrollRuns, id));
  }),
);

hrRouter.post(
  '/payroll-runs/:id(\\d+)/approve',
  guardModule('hr'),
  ah(async (req, res) => {
    const id = Number(req.params.id);
    await tx(async (c) => {
      const run = await one<{ status: string }>('SELECT status FROM payroll_runs WHERE id = $1 FOR UPDATE', [id], c);
      if (!run) throw notFound('Payroll run not found');
      if (run.status !== 'draft') throw badRequest('Only draft payroll runs can be approved');
      await query("UPDATE payroll_runs SET status = 'approved', updated_at = now() WHERE id = $1", [id], c);
      await audit(c, req.user?.id, 'approve', 'payroll-runs', id);
    });
    res.json(await getById(payrollRuns, id));
  }),
);

/** Mark as paid and post salaries to the ledger. */
hrRouter.post(
  '/payroll-runs/:id(\\d+)/pay',
  guardModule('hr'),
  ah(async (req, res) => {
    const id = Number(req.params.id);
    await tx(async (c) => {
      const run = await one<any>('SELECT * FROM payroll_runs WHERE id = $1 FOR UPDATE', [id], c);
      if (!run) throw notFound('Payroll run not found');
      if (run.status !== 'approved') throw badRequest('Approve the payroll run before paying it');
      await postJournal(c, {
        date: today(),
        memo: `Payroll ${run.number} (${run.period_start} – ${run.period_end})`,
        source: 'payroll',
        sourceRef: run.number,
        userId: req.user?.id,
        lines: [
          { account: 'payroll_expense', debit: run.total_gross },
          { account: 'bank', credit: run.total_net },
          { account: 'payroll_liabilities', credit: run.total_deductions },
        ],
      });
      await query("UPDATE payroll_runs SET status = 'paid', updated_at = now() WHERE id = $1", [id], c);
      await audit(c, req.user?.id, 'pay', 'payroll-runs', id);
    });
    res.json(await getById(payrollRuns, id));
  }),
);
