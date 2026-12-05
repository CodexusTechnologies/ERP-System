import { Router } from 'express';
import { guardModule } from '../../core/auth.js';
import { crudRouter } from '../../core/crud.js';
import { ah } from '../../core/errors.js';
import { query } from '../../db/pool.js';
import { activities, DEAL_STAGES, deals } from './entities.js';

export const crmRouter = Router();

/** Pipeline summary: count, value and weighted value per stage. */
crmRouter.get(
  '/deals/pipeline',
  guardModule('crm'),
  ah(async (_req, res) => {
    const rows = await query<{ stage: string; count: number; value: number; weighted: number }>(
      `SELECT stage, COUNT(*)::int AS count, COALESCE(SUM(value),0) AS value,
              ROUND(COALESCE(SUM(value * probability / 100.0),0), 2)::float AS weighted
       FROM crm_deals GROUP BY stage`,
    );
    const map = new Map(rows.map((r) => [r.stage, r]));
    res.json(DEAL_STAGES.map((s) => map.get(s) ?? { stage: s, count: 0, value: 0, weighted: 0 }));
  }),
);

crudRouter(deals, crmRouter);
crudRouter(activities, crmRouter);
