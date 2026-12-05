import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const badRequest = (msg: string, details?: unknown) => new HttpError(400, msg, details);
export const notFound = (msg = 'Not found') => new HttpError(404, msg);
export const forbidden = (msg = 'You do not have permission to perform this action') => new HttpError(403, msg);
export const conflict = (msg: string) => new HttpError(409, msg);

/** Wrap async route handlers so rejected promises reach the error middleware. */
export const ah =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    fn(req, res, next).catch(next);

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(400).json({ error: 'Validation failed', details: err.flatten().fieldErrors });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, details: err.details });
  }
  // PostgreSQL constraint errors -> friendly messages
  if (err?.code === '23505') return res.status(409).json({ error: 'A record with this value already exists', details: err.detail });
  if (err?.code === '23503') return res.status(409).json({ error: 'This record is referenced by other records or references a missing record', details: err.detail });
  if (err?.code === '23514') return res.status(400).json({ error: 'A value is outside the allowed range', details: err.constraint });
  if (err?.code === '22P02') return res.status(400).json({ error: 'Invalid input value' });
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
}
