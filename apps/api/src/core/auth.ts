import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { HttpError, forbidden } from './errors.js';
import { can, type Module, type Role } from './rbac.js';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signToken(user: AuthUser): string {
  return jwt.sign(user, config.jwtSecret, { expiresIn: config.jwtExpiresIn as any });
}

export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : undefined;
  if (!token) return next(new HttpError(401, 'Authentication required'));
  try {
    const payload = jwt.verify(token, config.jwtSecret) as AuthUser & { iat: number; exp: number };
    req.user = { id: payload.id, name: payload.name, email: payload.email, role: payload.role };
    next();
  } catch {
    next(new HttpError(401, 'Session expired or invalid token'));
  }
}

/** Require read or write permission on a module. */
export const requirePerm = (module: Module, mode: 'read' | 'write') => (req: Request, _res: Response, next: NextFunction) => {
  if (!req.user) return next(new HttpError(401, 'Authentication required'));
  if (!can(req.user.role, module, mode)) return next(forbidden());
  next();
};

/** Method-aware guard: GET/HEAD need read; everything else needs write. */
export const guardModule = (module: Module) => (req: Request, res: Response, next: NextFunction) =>
  requirePerm(module, req.method === 'GET' || req.method === 'HEAD' ? 'read' : 'write')(req, res, next);
