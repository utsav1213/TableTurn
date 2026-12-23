import { badRequest } from './menu.errors';

/**
 * Canonical station aliases matching all 17 observed values in
 * BOWLFUL_BRANDS_MENU_09DEC.xlsx mapped to the 7 BRD stations.
 */
const STATION_ALIASES: Record<string, string> = {
  curry: 'CURRY',
  'curry station': 'CURRY',
  gravy: 'CURRY',

  wok: 'WOK',
  'wok station': 'WOK',
  chinese: 'WOK',

  tawa: 'TAWA',
  'tawa station': 'TAWA',

  biryani: 'BIRYANI',
  'biryani station': 'BIRYANI',

  grill: 'GRILL',
  'grill station': 'GRILL',
  tandoor: 'GRILL',

  fry: 'FRY',
  fryer: 'FRY',
  'fry station': 'FRY',

  cold: 'COLD',
  'cold station': 'COLD',
  'cold/assembly': 'COLD',
  'cold / assembly': 'COLD',
};

/**
 * Provisional packaging code aliases from BOWLFUL_BRANDS_MENU_09DEC.xlsx
 * (decision-log.md Q11 — pending client confirmation before full menu load).
 */
const PACKAGING_ALIASES: Record<string, string> = {
  'bowl 750ml': 'BWL-750',
  bwl750: 'BWL-750',
  'bwl-750': 'BWL-750',
  '3 comp tray': 'DD-3CP',
  'dd-3cp': 'DD-3CP',
  'dd-5cp': 'DD-5CP',
  box: 'WS-BOX',
  'ws-box': 'WS-BOX',
  'foil+bag': 'WS-FOIL',
  'ws-foil': 'WS-FOIL',
  'btl-300': 'BTL-300',
};

export function collapseWhitespace(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/**
 * Normalize station names (e.g., "Gravy" -> "CURRY", "Tandoor" -> "GRILL",
 * "Fryer" -> "FRY", "Cold/Assembly" -> "COLD", "Chinese" -> "WOK").
 */
export function normalizeStationName(stationName: string): string {
  const key = collapseWhitespace(stationName).toLowerCase();
  if (!key) {
    throw badRequest('INVALID_STATION', 'Station name cannot be blank');
  }

  const mapped = STATION_ALIASES[key];
  if (!mapped) {
    throw badRequest(
      'UNKNOWN_STATION',
      `Unrecognized station "${stationName}". Expected one of: CURRY, WOK, TAWA, BIRYANI, GRILL, FRY, COLD`
    );
  }

  return mapped;
}

/**
 * Normalize a base preparation name for case- and spacing-insensitive matching
 * (handles "RAJMA", "CHOLE", "PEPPER MASALA", etc. from the Excel file).
 */
export function normalizeBasePrepName(name: string): string {
  const normalized = collapseWhitespace(name).toLowerCase();
  if (!normalized) {
    throw badRequest('INVALID_BASE_PREP', 'Base preparation name cannot be blank');
  }
  return normalized;
}

/**
 * Normalize packaging code aliases (provisional per Q11).
 */
export function normalizePackagingCode(code: string): string {
  const key = collapseWhitespace(code).toLowerCase();
  if (!key) {
    throw badRequest('INVALID_PACKAGING', 'Packaging code cannot be blank');
  }
  return PACKAGING_ALIASES[key] ?? collapseWhitespace(code).toUpperCase().replace(/\s+/g, '-');
}

/**
 * Normalize SKU: strip whitespace and uppercase.
 */
export function normalizeSku(sku: string): string {
  const normalized = sku.replace(/\s+/g, '').toUpperCase();
  if (!normalized) {
    throw badRequest('INVALID_SKU', 'SKU cannot be blank');
  }
  return normalized;
}

/**
 * Parse veg/non-veg marking strictly. Never silently defaults invalid strings.
 */
export function parseVegMark(vegNv: string | boolean): boolean {
  if (typeof vegNv === 'boolean') return vegNv;

  const key = collapseWhitespace(vegNv).toLowerCase();
  if (key === 'veg' || key === 'vegetarian') {
    return true;
  }
  if (
    key === 'nv' ||
    key === 'non veg' ||
    key === 'non-veg' ||
    key === 'nonveg' ||
    key === 'non vegetarian' ||
    key === 'non-vegetarian'
  ) {
    return false;
  }

  throw badRequest('INVALID_VEG_MARK', `Unrecognized veg/non-veg value "${vegNv}"`);
}

/**
 * Parse prep time into whole minutes within [1, 120] (Design Doc v1.2 §4.3).
 * Handles: 12, "12", "12 min", "12m", "15 mins", "0:12", "1:15", "10-12" (takes max).
 */
export function parsePrepTime(prepTime: string | number): number {
  let minutes: number;

  if (typeof prepTime === 'number') {
    if (!Number.isFinite(prepTime) || !Number.isInteger(prepTime)) {
      throw badRequest('INVALID_PREP_TIME', `Prep time must be a whole number of minutes, got ${prepTime}`);
    }
    minutes = prepTime;
  } else {
    const str = collapseWhitespace(prepTime).toLowerCase();
    if (!str) {
      throw badRequest('INVALID_PREP_TIME', 'Prep time cannot be blank');
    }

    const colonMatch = str.match(/^(\d+):(\d{1,2})$/);
    const rangeMatch = str.match(/^(\d+)\s*-\s*(\d+)\s*(?:m|min|mins|minute|minutes)?$/);
    const simpleMatch = str.match(/^(\d+)\s*(?:m|min|mins|minute|minutes)?$/);

    if (colonMatch) {
      const hours = parseInt(colonMatch[1], 10);
      const mins = parseInt(colonMatch[2], 10);
      if (mins >= 60) {
        throw badRequest('INVALID_PREP_TIME', `Invalid H:MM prep time "${prepTime}"`);
      }
      minutes = hours * 60 + mins;
    } else if (rangeMatch) {
      const low = parseInt(rangeMatch[1], 10);
      const high = parseInt(rangeMatch[2], 10);
      minutes = Math.max(low, high);
    } else if (simpleMatch) {
      minutes = parseInt(simpleMatch[1], 10);
    } else {
      throw badRequest('INVALID_PREP_TIME', `Unrecognized prep time format "${prepTime}"`);
    }
  }

  if (minutes < 1 || minutes > 120) {
    throw badRequest('INVALID_PREP_TIME', `Prep time must be between 1 and 120 minutes, got ${minutes}`);
  }

  return minutes;
}

/**
 * Convert rupees (e.g., from spreadsheet) to integer paise (INR * 100).
 */
export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees) || rupees < 0) {
    throw badRequest('INVALID_PRICE', `Price in rupees must be a non-negative finite number, got ${rupees}`);
  }
  return Math.round(rupees * 100);
}

/**
 * Return UTC midnight Date representing the current calendar date in IST (Asia/Kolkata).
 * Used for comparing against PostgreSQL DATE columns such as OutletBrand.stoppedForDate.
 */
export function getTodayIstDate(now: Date = new Date()): Date {
  const istParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  return new Date(`${istParts}T00:00:00.000Z`);
}

/**
 * Parse a YYYY-MM-DD date string into a UTC midnight Date for DATE columns.
 */
export function parseIsoDateOnly(dateStr: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw badRequest('INVALID_DATE', `Expected date in YYYY-MM-DD format, got "${dateStr}"`);
  }
  const parsed = new Date(`${dateStr}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== dateStr) {
    throw badRequest('INVALID_DATE', `Invalid calendar date "${dateStr}"`);
  }
  return parsed;
}
