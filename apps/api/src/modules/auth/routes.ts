import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { authenticate, signToken } from '../../core/auth.js';
import { ah, badRequest, HttpError } from '../../core/errors.js';
import { permissionsFor, type Role } from '../../core/rbac.js';
import { audit } from '../../core/util.js';
import { one, pool, query } from '../../db/pool.js';

export const authRouter = Router();

// Basic in-memory brute-force protection: 10 failed attempts per email+IP per 15 minutes.
const failures = new Map<string, { count: number; until: number }>();
const WINDOW_MS = 15 * 60 * 1000;

authRouter.post(
  '/auth/login',
  ah(async (req, res) => {
    const { email, password } = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(req.body);
    const key = `${email.toLowerCase()}|${req.ip}`;
    const f = failures.get(key);
    if (f && f.count >= 10 && f.until > Date.now()) throw new HttpError(429, 'Too many failed attempts. Try again later.');

    const user = await one<{ id: number; name: string; email: string; role: Role; password_hash: string; active: boolean }>(
      'SELECT * FROM users WHERE lower(email) = lower($1)',
      [email],
    );
    if (!user || !user.active || !(await bcrypt.compare(password, user.password_hash))) {
      failures.set(key, { count: (f && f.until > Date.now() ? f.count : 0) + 1, until: Date.now() + WINDOW_MS });
      throw new HttpError(401, 'Invalid email or password');
    }
    failures.delete(key);
    await query('UPDATE users SET last_login_at = now() WHERE id = $1', [user.id]);
    await audit(pool, user.id, 'login', 'users', user.id);
    const authUser = { id: user.id, name: user.name, email: user.email, role: user.role };
    res.json({ token: signToken(authUser), user: { ...authUser, permissions: permissionsFor(user.role) } });
  }),
);

authRouter.get(
  '/auth/me',
  authenticate,
  ah(async (req, res) => {
    const user = await one<{ id: number; name: string; email: string; role: Role }>(
      'SELECT id, name, email, role FROM users WHERE id = $1 AND active',
      [req.user!.id],
    );
    if (!user) throw new HttpError(401, 'User no longer active');
    res.json({ ...user, permissions: permissionsFor(user.role) });
  }),
);

authRouter.post(
  '/auth/change-password',
  authenticate,
  ah(async (req, res) => {
    const { current_password, new_password } = z
      .object({ current_password: z.string(), new_password: z.string().min(8, 'Use at least 8 characters') })
      .parse(req.body);
    const user = await one<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = $1', [req.user!.id]);
    if (!user || !(await bcrypt.compare(current_password, user.password_hash))) throw badRequest('Current password is incorrect');
    await query('UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2', [await bcrypt.hash(new_password, 10), req.user!.id]);
    res.json({ ok: true });
  }),
);
