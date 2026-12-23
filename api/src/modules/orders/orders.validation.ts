import { z } from 'zod';
import { badRequest } from '../menu/menu.errors';

export const STATIONS = ['CURRY', 'WOK', 'TAWA', 'BIRYANI', 'GRILL', 'FRY', 'COLD'] as const;

/** Prices or totals sent by the browser are not listed here, so they are ignored. */
export const createOrderSchema = z.object({
  outletId: z.string().min(1).max(100),
  brandId: z.string().min(1).max(100),
  source: z.literal('WEBSITE'), // Phone and app orders come after the first slice
  lines: z
    .array(z.object({ dishId: z.string().min(1).max(100), quantity: z.number().int().min(1).max(100) }))
    .min(1)
    .max(50)
    .refine((lines) => new Set(lines.map((line) => line.dishId)).size === lines.length, {
      message: 'Each dish may appear only once',
    }),
});
export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const ticketQuerySchema = z.object({
  station: z.enum(STATIONS),
  outletId: z.string().min(1).max(100).optional(),
});

export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw badRequest('VALIDATION_ERROR', 'Some data is missing or wrong', result.error.issues);
  }
  return result.data;
}
