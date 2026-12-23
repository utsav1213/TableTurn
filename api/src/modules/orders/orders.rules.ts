import { createHash, randomBytes, randomInt } from 'node:crypto';

/** Small rules with no database access, so they are easy to read and test. */

const PACKING_MINUTES = 3;

/** BRD §11.1: time placed + the LONGEST prep time + 3 minutes packing. */
export function promisedTime(placedAt: Date, prepMinutes: number[]): Date {
  const minutes = Math.max(...prepMinutes) + PACKING_MINUTES;
  return new Date(placedAt.getTime() + minutes * 60_000);
}

/** Four random digits as text, not already used by one of the kitchen's open orders. */
export function newHandoverCode(usedCodes: Set<string>): string {
  if (usedCodes.size >= 10_000) throw new Error('No free handover code at this kitchen');
  for (;;) {
    const code = String(randomInt(10_000)).padStart(4, '0');
    if (!usedCodes.has(code)) return code;
  }
}

export function newOrderToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Only the hash is stored, so reading the database does not reveal usable tokens. */
export function hashOrderToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export interface DishToCook {
  orderLineId: string;
  quantity: number;
  bases: { basePrepId: string; stationId: string }[];
}

export interface PlannedPart {
  basePrepId: string;
  orderLineId: string;
  quantity: number;
}

/** Kitchen routing: one ticket per station, holding every base that station cooks. */
export function planTickets(dishes: DishToCook[]): Map<string, PlannedPart[]> {
  const byStation = new Map<string, PlannedPart[]>();
  for (const dish of dishes) {
    for (const base of dish.bases) {
      const parts = byStation.get(base.stationId) ?? [];
      parts.push({ basePrepId: base.basePrepId, orderLineId: dish.orderLineId, quantity: dish.quantity });
      byStation.set(base.stationId, parts);
    }
  }
  return byStation;
}
