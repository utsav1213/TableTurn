export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const badRequest = (code: string, message: string, details?: unknown) =>
  new AppError(400, code, message, details);

export const unauthorized = (message = 'Authentication required') =>
  new AppError(401, 'UNAUTHORIZED', message);

export const notFound = (message = 'Resource not found') =>
  new AppError(404, 'NOT_FOUND', message);

export const conflict = (code: string, message: string) =>
  new AppError(409, code, message);

export const unprocessable = (code: string, message: string, details?: unknown) =>
  new AppError(422, code, message, details);

/**
 * Translate known Prisma / PostgreSQL errors into safe HTTP AppErrors
 * without leaking raw database internals.
 */
export function mapKnownError(error: unknown): AppError | null {
  if (error instanceof AppError) {
    return error;
  }

  if (typeof error === 'object' && error !== null) {
    const err = error as { code?: string; message?: string };

    if (err.code === 'P2002') {
      return conflict('DUPLICATE_RESOURCE', 'A record with the same unique key already exists');
    }
    if (err.code === 'P2003') {
      return badRequest('INVALID_REFERENCE', 'Referenced record does not exist or cannot be removed');
    }
    if (err.code === 'P2025') {
      return notFound('Resource not found');
    }
    if (typeof err.message === 'string' && err.message.includes('VEG_RULE_VIOLATION')) {
      return unprocessable(
        'VEG_RULE_VIOLATION',
        'A dish with any non-veg base preparation cannot be marked vegetarian'
      );
    }
  }

  return null;
}
