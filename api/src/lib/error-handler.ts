import type { NextFunction, Request, Response } from 'express';
import { mapKnownError } from '../modules/menu/menu.errors';

/** Turns every thrown error into the { error, message, details } format of API_CONTRACT.md. */
export function errorHandler(error: unknown, _req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) return next(error);

  const known = mapKnownError(error);
  if (known) {
    return res.status(known.statusCode).json({
      error: known.code,
      message: known.message,
      ...(known.details !== undefined ? { details: known.details } : {}),
    });
  }

  // express.json() errors, such as broken JSON or a body that is too large
  const status = (error as { status?: unknown } | null)?.status;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    return res.status(status).json({ error: 'VALIDATION_ERROR', message: 'The request body could not be read' });
  }

  console.error('Unexpected error:', error);
  return res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Something went wrong' });
}
