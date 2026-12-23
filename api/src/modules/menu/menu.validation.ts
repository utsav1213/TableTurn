import { z } from 'zod';
import { badRequest } from './menu.errors';

export const createBrandSchema = z.object({
  name: z.string().trim().min(1).max(100),
  code: z.string().trim().min(1).max(10),
  color: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a 6-digit hex code').nullable().optional(),
});

export const createPackagingSchema = z.object({
  brandCode: z.string().trim().min(1).max(10),
  code: z.string().trim().min(1).max(32),
  name: z.string().trim().min(1).max(100),
});

export const createStationSchema = z.object({
  name: z.string().trim().min(1).max(100),
});

export const createBasePrepSchema = z.object({
  name: z.string().trim().min(1).max(120),
  stationName: z.string().trim().min(1).max(100),
  batchSize: z.string().trim().min(1).max(64).nullable().optional(),
  holdingTime: z.string().trim().min(1).max(64).nullable().optional(),
  owner: z.string().trim().min(1).max(100).nullable().optional(),
  isVeg: z.boolean(),
});

export const updateBasePrepVegSchema = z.object({
  isVeg: z.boolean(),
});

export const createMenuItemSchema = z.object({
  sku: z.string().trim().min(1).max(32),
  name: z.string().trim().min(1).max(160),
  brandCode: z.string().trim().min(1).max(10),
  basePrepNames: z.array(z.string().trim().min(1).max(120)).min(1),
  priceOwnSite: z.number().int().min(0),
  priceApps: z.number().int().min(0).nullable().optional(),
  prepTime: z.number().int().min(1).max(120),
  packagingCode: z.string().trim().min(1).max(32).nullable().optional(),
  isVeg: z.boolean(),
  isLive: z.boolean(),
});

export const updateMenuItemLiveSchema = z.object({
  isLive: z.boolean(),
});

export const assignMenuItemToOutletSchema = z.object({
  price: z.number().int().min(0).nullable().optional(),
  isAvailable: z.boolean().optional(),
});

export const setOutletBaseSoldOutSchema = z.object({
  soldOut: z.boolean(),
  changedBy: z.string().trim().min(1).max(100).nullable().optional(),
});

export const setOutletBrandStoppedSchema = z.object({
  stoppedForDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').nullable(),
});

export function parseBody<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw badRequest('VALIDATION_ERROR', 'Invalid request body', result.error.issues);
  }
  return result.data;
}
