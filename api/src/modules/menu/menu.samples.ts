import type { PrismaClient } from '../../generated/prisma/client';
import {
  collapseWhitespace,
  normalizeBasePrepName,
  normalizePackagingCode,
  normalizeStationName,
  parsePrepTime,
  parseVegMark,
  rupeesToPaise,
} from './menu.normalizers';

/**
 * Three items of different types, copied exactly from the ALL_BRANDS sheet of
 * BOWLFUL_BRANDS_MENU_09DEC.xlsx. Only these are loaded until the client has
 * seen the trial-run report (D-009).
 */
export const SAMPLE_FILE_ROWS = [
  {
    rowNumber: 8, BRAND: 'Bowlful', SKU: 'BO105', DISH: 'Chicken Biryani Bowl', PRICE_OWN_SITE: 269, PRICE_APPS: 282,
    BASE_PREP: 'Chicken biryani', STATION: 'BIRYANI', PREP_TIME: '0:12', PACKAGING: 'bowl 750ml', 'VEG/NV': 'non veg', LIVE: 'Y',
  },
  {
    rowNumber: 5, BRAND: 'WrapStreet', SKU: 'WR124', DISH: 'Kadai Chicken Wrap', PRICE_OWN_SITE: 209, PRICE_APPS: 219,
    BASE_PREP: 'Kadai masala', STATION: 'Curry station', PREP_TIME: '12', PACKAGING: 'WS-FOIL', 'VEG/NV': 'Non-Veg', LIVE: 'Y',
  },
  {
    rowNumber: 2, BRAND: 'Desi Dabba', SKU: 'DE132', DISH: 'Rajma Chawal Dabba', PRICE_OWN_SITE: 179, PRICE_APPS: 188,
    BASE_PREP: 'RAJMA', STATION: 'Curry station', PREP_TIME: '12', PACKAGING: '', 'VEG/NV': 'Non-Veg', LIVE: 'N',
  },
] as const;

/** The client's file says nothing about these, so they are our defaults and not client data. */
export const NOT_IN_CLIENT_FILE = {
  timeSlot: 'All day',
  choices: 'No choices',
  portion: '1 portion',
} as const;

const rupees = (paise: number | null) => (paise === null ? '(blank)' : `₹${paise / 100}`);

/** Each sample item as it is saved now, compared with its row in the client's file. */
export async function getSampleItems(prisma: PrismaClient, organizationId: string) {
  const items = await prisma.menuItem.findMany({
    where: {
      organizationId,
      isActive: true,
      OR: SAMPLE_FILE_ROWS.map((row) => ({ sku: row.SKU, brand: { name: row.BRAND } })),
    },
    include: {
      brand: true,
      packaging: true,
      dishBases: { include: { basePrep: { include: { station: true } } } },
      outlets: { include: { outlet: true }, orderBy: { outlet: { name: 'asc' } } },
    },
  });

  return SAMPLE_FILE_ROWS.flatMap((row) => {
    const item = items.find((i) => i.sku === row.SKU && i.brand.name === row.BRAND);
    if (!item) return []; // not loaded yet

    const bases = item.dishBases.map((link) => link.basePrep);
    const stations = [...new Set(bases.map((base) => base.station.normalizedName))];
    const check = (column: string, file: string | number, saved: string, matches: boolean) => ({
      column, file: String(file) || '(blank)', saved, matches,
    });

    const questions: string[] = [];
    if (!item.packaging) questions.push('Packaging is blank in the file. The item stays off sale until the client gives it.');
    if (!item.isVeg && bases.length > 0 && bases.every((base) => base.isVeg)) {
      questions.push('The file says non-veg, but we believe its base is veg. The client must confirm.');
    }

    return [{
      id: item.id,
      sku: item.sku,
      name: item.name,
      brand: { name: item.brand.name, code: item.brand.code, color: item.brand.color },
      stations,
      isVeg: item.isVeg,
      isLive: item.isLive,
      outletPrices: item.outlets.map((link) => ({
        outletId: link.outletId,
        outletName: link.outlet.name,
        price: link.price ?? item.priceOwnSite,
        isOwnPrice: link.price !== null, // false: the one price in the file is used
        isAvailable: link.isAvailable,
      })),
      teamDefaults: NOT_IN_CLIENT_FILE,
      fileRowNumber: row.rowNumber,
      checks: [
        check('BRAND', row.BRAND, item.brand.name, true), // found by brand and SKU above
        check('SKU', row.SKU, item.sku, true),
        check('DISH', row.DISH, item.name, item.name === collapseWhitespace(row.DISH)),
        check('PRICE_OWN_SITE', row.PRICE_OWN_SITE, rupees(item.priceOwnSite), item.priceOwnSite === rupeesToPaise(row.PRICE_OWN_SITE)),
        check('PRICE_APPS', row.PRICE_APPS, rupees(item.priceApps), item.priceApps === rupeesToPaise(row.PRICE_APPS)),
        check('BASE_PREP', row.BASE_PREP, bases.map((base) => base.name).join(', ') || '(none)',
          bases.length === 1 && bases[0].normalizedName === normalizeBasePrepName(row.BASE_PREP)),
        check('STATION', row.STATION, stations.join(', ') || '(none)',
          stations.length === 1 && stations[0] === normalizeStationName(row.STATION)),
        check('PREP_TIME', row.PREP_TIME, `${item.prepTime} min`, item.prepTime === parsePrepTime(row.PREP_TIME)),
        check('PACKAGING', row.PACKAGING, item.packaging?.code ?? '(blank)',
          (item.packaging?.code ?? null) === (row.PACKAGING ? normalizePackagingCode(row.PACKAGING) : null)),
        check('VEG/NV', row['VEG/NV'], item.isVeg ? 'Veg' : 'Non-veg', item.isVeg === parseVegMark(row['VEG/NV'])),
        check('LIVE', row.LIVE, item.isLive ? 'On sale' : 'Off sale', item.isLive === (row.LIVE === 'Y')),
      ],
      questions,
    }];
  });
}
