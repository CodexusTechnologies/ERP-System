import { Router } from 'express';
import { guardModule } from '../../core/auth.js';
import { crudRouter, getById } from '../../core/crud.js';
import { ah } from '../../core/errors.js';
import { query } from '../../db/pool.js';
import { projects, tasks } from './entities.js';

export const projectsRouter = Router();

/** Project with its task board and effort summary. */
projectsRouter.get(
  '/projects/:id(\\d+)/overview',
  guardModule('projects'),
  ah(async (req, res) => {
    const id = Number(req.params.id);
    const project = await getById(projects, id);
    const taskRows = await query(
      `SELECT t.*, e.first_name || ' ' || e.last_name AS assignee_name FROM project_tasks t
       LEFT JOIN employees e ON e.id = t.assignee_id WHERE t.project_id = $1
       ORDER BY CASE t.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END, t.due_date NULLS LAST`,
      [id],
    );
    const hours = taskRows.reduce(
      (acc: { estimated: number; logged: number }, t: any) => ({ estimated: acc.estimated + t.estimated_hours, logged: acc.logged + t.logged_hours }),
      { estimated: 0, logged: 0 },
    );
    res.json({ project, tasks: taskRows, hours });
  }),
);

crudRouter(projects, projectsRouter);
crudRouter(tasks, projectsRouter);
