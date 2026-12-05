import compression from 'compression';
import cors from 'cors';
import express, { Router } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './config.js';
import { authenticate } from './core/auth.js';
import { errorHandler } from './core/errors.js';
import { permissionsFor, ROLES } from './core/rbac.js';
import { adminRouter } from './modules/admin/routes.js';
import { authRouter } from './modules/auth/routes.js';
import { crmRouter } from './modules/crm/routes.js';
import { financeRouter } from './modules/finance/routes.js';
import { hrRouter } from './modules/hr/routes.js';
import { inventoryRouter } from './modules/inventory/routes.js';
import { manufacturingRouter } from './modules/manufacturing/routes.js';
import { projectsRouter } from './modules/projects/routes.js';
import { purchasingRouter } from './modules/purchasing/routes.js';
import { entityMeta } from './modules/registry.js';
import { reportsRouter } from './modules/reports/routes.js';
import { salesRouter } from './modules/sales/routes.js';
import { pool } from './db/pool.js';

export function createApp({ logging = config.env !== 'test' } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin, credentials: false }));
  app.use(compression());
  app.use(express.json({ limit: '2mb' }));
  if (logging) app.use(morgan(config.env === 'production' ? 'combined' : 'dev'));

  app.get('/health', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok', database: 'up' });
    } catch {
      res.status(503).json({ status: 'degraded', database: 'down' });
    }
  });

  const api = Router();
  api.use(authRouter); // /auth/login is public; others authenticate themselves

  const secured = Router();
  secured.use(authenticate);
  secured.get('/meta', (req, res) =>
    res.json({ entities: entityMeta(), roles: ROLES, permissions: permissionsFor(req.user!.role) }),
  );
  for (const r of [reportsRouter, crmRouter, salesRouter, purchasingRouter, inventoryRouter, financeRouter, hrRouter, projectsRouter, manufacturingRouter, adminRouter]) {
    secured.use(r);
  }
  api.use(secured);
  app.use('/api', api);
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint not found' }));
  app.use(errorHandler);
  return app;
}
