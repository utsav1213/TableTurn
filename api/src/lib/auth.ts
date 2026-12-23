import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { AppError, unauthorized } from '../modules/menu/menu.errors';

/**
 * Checks staff access tokens. The login API (not built yet) must create its
 * tokens with signAccessToken() so that these checks accept them.
 */

export const ACCESS_TOKEN_SECONDS = 15 * 60;

export const ROLES = [
  'ADMINISTRATOR',
  'HEAD_CHEF',
  'SHIFT_LEAD',
  'STATION',
  'ORDER_DESK',
  'PACKER',
  'VIEWER',
] as const;
export type Role = (typeof ROLES)[number];

const staffSchema = z.object({
  userId: z.string().min(1),
  organizationId: z.string().min(1),
  role: z.enum(ROLES),
  allOutlets: z.boolean(), // true = may use every kitchen of the company (D-008)
  outletId: z.string().min(1).nullable(),
  station: z.string().min(1).nullable(), // e.g. "CURRY", for the STATION role
});
export type StaffAuth = z.infer<typeof staffSchema>;

function getSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET must be set and at least 32 characters long');
  }
  return secret;
}

/** Called when the server starts, so a missing secret is noticed at once. */
export function assertAuthConfigured(): void {
  getSecret();
}

export function signAccessToken(staff: StaffAuth, expiresInSeconds = ACCESS_TOKEN_SECONDS): string {
  return jwt.sign(staffSchema.parse(staff), getSecret(), {
    algorithm: 'HS256',
    expiresIn: expiresInSeconds,
  });
}

export function verifyAccessToken(token: string): StaffAuth & { expiresAt: Date } {
  const secret = getSecret();
  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
    const staff = staffSchema.parse(payload);
    const { exp } = z.object({ exp: z.number() }).parse(payload);
    return { ...staff, expiresAt: new Date(exp * 1000) };
  } catch {
    throw unauthorized('Login is missing, wrong or expired');
  }
}

/** Reads the staff member from the Authorization header, or null when there is none. */
export function readStaff(req: Request): StaffAuth | null {
  const header = req.header('authorization');
  if (header === undefined) return null;
  const match = /^Bearer (\S+)$/i.exec(header);
  if (!match) throw unauthorized('Login is missing, wrong or expired');
  return verifyAccessToken(match[1]);
}

/** Allows only the given roles, and puts the staff member in res.locals.auth. */
export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const staff = readStaff(req);
    if (!staff) throw unauthorized();
    if (!roles.includes(staff.role)) throw forbidden('Your role is not allowed to do this');
    res.locals.auth = staff;
    next();
  };
}

export const forbidden = (message: string) => new AppError(403, 'FORBIDDEN', message);
