/**
 * Idempotent seed script for Bowlful Kitchens sample menu data.
 * Uses integer paise (INR * 100), normalized keys, Packaging, and M:N DishBase.
 *
 * Per Design Document v1.2 (D-009), only the 3 sample rows are seeded here —
 * do NOT load the full 40-dish Excel file until the trial-run report and thali
 * base lists are reviewed with the client.
 */

import { PrismaPg } from '@prisma/adapter-pg';
import dotenv from 'dotenv';
import { PrismaClient } from '../generated/prisma/client';
import {
  normalizeBasePrepName,
  normalizePackagingCode,
  normalizeSku,
  normalizeStationName,
  parsePrepTime,
  parseVegMark,
  rupeesToPaise,
} from '../modules/menu/menu.normalizers';

dotenv.config();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is not configured');
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const BRANDS = [
  { name: 'Bowlful', code: 'BO', color: '#FF6B35' }, // Provisional hex; confirm with client (R17)
  { name: 'WrapStreet', code: 'WR', color: '#4ECDC4' }, // Provisional hex; confirm with client (R17)
  { name: 'Desi Dabba', code: 'DE', color: '#FFD93D' }, // Provisional hex; confirm with client (R17)
];

const STATIONS = [
  { name: 'Curry station' },
  { name: 'Wok station' },
  { name: 'Tawa station' },
  { name: 'Biryani' },
  { name: 'Grill' },
  { name: 'Fryer' },
  { name: 'Cold/Assembly' },
];

const PACKAGING = [
  { brandCode: 'BO', code: 'BWL-750', name: '750ml Bowl' },
  { brandCode: 'WR', code: 'WS-FOIL', name: 'WrapStreet Foil & Bag' },
  { brandCode: 'WR', code: 'WS-BOX', name: 'WrapStreet Box' },
  { brandCode: 'WR', code: 'BTL-300', name: '300ml Bottle' },
  { brandCode: 'DE', code: 'DD-3CP', name: '3-Compartment Tray' },
  { brandCode: 'DE', code: 'DD-5CP', name: '5-Compartment Tray' },
  { brandCode: 'DE', code: 'BTL-300', name: '300ml Bottle' },
];

// All 24 bases from BOWLFUL_BRANDS_MENU_09DEC.xlsx (BASE_PREPS sheet).
// NOTE: "Kadai masala" and "Thai green curry" isVeg=false are provisional pending Head Chef confirmation (Q10/D-009).
const BASE_PREPS = [
  { name: 'Butter chicken gravy', station: 'Curry', batchSize: null, holdingTime: '6 hrs', owner: 'Joseph', isVeg: false },
  { name: 'Rajma', station: 'Curry', batchSize: '3 kg batch', holdingTime: '8 hours', owner: 'Joseph', isVeg: true },
  { name: 'Chole', station: 'Curry', batchSize: '20 portions', holdingTime: null, owner: 'Asif', isVeg: true },
  { name: 'Kadai masala', station: 'Curry', batchSize: '4 kg', holdingTime: null, owner: null, isVeg: false },
  { name: 'Makhani gravy', station: 'Curry', batchSize: '5kg', holdingTime: '6 hrs', owner: 'Joseph', isVeg: true },
  { name: 'Dal khichdi', station: 'Curry', batchSize: '4 kg', holdingTime: '6 hrs', owner: 'Ravi', isVeg: true },
  { name: 'Egg curry', station: 'Curry', batchSize: null, holdingTime: '8 hours', owner: null, isVeg: false },
  { name: 'Chicken biryani', station: 'Biryani', batchSize: '20 portions', holdingTime: '6 hrs', owner: 'Ravi', isVeg: false },
  { name: 'Veg biryani', station: 'Biryani', batchSize: '4 kg', holdingTime: '1 day', owner: 'Joseph', isVeg: true },
  { name: 'Chicken sukka', station: 'Tawa', batchSize: '4 kg', holdingTime: null, owner: 'Ravi', isVeg: false },
  { name: 'Egg bhurji', station: 'Tawa', batchSize: '20 portions', holdingTime: null, owner: null, isVeg: false },
  { name: 'Chilli paneer', station: 'Wok', batchSize: null, holdingTime: '1 day', owner: null, isVeg: true },
  { name: 'Pepper masala', station: 'Wok', batchSize: '5kg', holdingTime: '4h', owner: 'Asif', isVeg: true },
  { name: 'Schezwan sauce', station: 'Wok', batchSize: '4 kg', holdingTime: '1 day', owner: null, isVeg: true },
  { name: 'Thai green curry', station: 'Wok', batchSize: null, holdingTime: '1 day', owner: 'Joseph', isVeg: false },
  { name: 'Paneer tikka', station: 'Grill', batchSize: '5kg', holdingTime: '8 hours', owner: 'Joseph', isVeg: true },
  { name: 'Peri peri chicken', station: 'Grill', batchSize: '5kg', holdingTime: null, owner: 'Ravi', isVeg: false },
  { name: 'Fries', station: 'Fry', batchSize: '3 kg batch', holdingTime: null, owner: null, isVeg: true },
  { name: 'Aloo tikki', station: 'Fry', batchSize: '5kg', holdingTime: '1 day', owner: 'Ravi', isVeg: true },
  { name: 'Falafel', station: 'Fry', batchSize: '4 kg', holdingTime: '8 hours', owner: null, isVeg: true },
  { name: 'Curd rice', station: 'Cold', batchSize: '5kg', holdingTime: null, owner: 'Ravi', isVeg: true },
  { name: 'Dessert', station: 'Cold', batchSize: '5kg', holdingTime: '1 day', owner: 'Joseph', isVeg: true },
  { name: 'Beverage', station: 'Cold', batchSize: null, holdingTime: null, owner: 'Asif', isVeg: true },
  { name: 'Thali assembly', station: 'Curry', batchSize: '4 kg', holdingTime: '8 hours', owner: 'Asif', isVeg: true },
];

// Three sample dishes from BOWLFUL_BRANDS_MENU_09DEC.xlsx (ALL_BRANDS sheet).
// Prices are raw rupee values converted via rupeesToPaise() before saving.
const SAMPLE_MENU_ITEMS = [
  {
    brandCode: 'BO',
    sku: 'BO105',
    dish: 'Chicken Biryani Bowl',
    priceOwnSiteRupees: 269,
    priceAppsRupees: 282,
    basePreps: ['Chicken biryani'],
    prepTime: '0:12',
    packagingCode: 'bowl 750ml',
    vegNv: 'non veg',
    live: true,
  },
  {
    brandCode: 'WR',
    sku: 'WR124',
    dish: 'Kadai Chicken Wrap',
    priceOwnSiteRupees: 209,
    priceAppsRupees: 219,
    basePreps: ['Kadai masala'],
    prepTime: '12',
    packagingCode: 'WS-FOIL',
    vegNv: 'Non-Veg',
    live: true,
  },
  {
    // Design Doc v1.2 §4.5: Excel marks DE132 as "Non-Veg" while Rajma base is veg, and
    // packaging is blank — keep isVeg=false & isLive=false (off sale) pending client confirmation.
    brandCode: 'DE',
    sku: 'DE132',
    dish: 'Rajma Chawal Dabba',
    priceOwnSiteRupees: 179,
    priceAppsRupees: 188,
    basePreps: ['RAJMA'],
    prepTime: '12',
    packagingCode: null,
    vegNv: 'Non-Veg',
    live: false,
  },
];

async function main() {
  console.log('Starting idempotent menu seed...\n');

  const org = await prisma.organization.upsert({
    where: { id: 'bowlful-org-id' },
    update: {},
    create: {
      id: 'bowlful-org-id',
      name: 'Bowlful Kitchens Pvt. Ltd.',
    },
  });

  const hsrOutlet = await prisma.outlet.upsert({
    where: { id: 'hsr-outlet-id' },
    update: {},
    create: {
      id: 'hsr-outlet-id',
      name: 'HSR Layout',
      location: '19th Main, Sector 2, HSR Layout, Bengaluru 560102',
      organizationId: org.id,
      isActive: true,
    },
  });

  const whitefieldOutlet = await prisma.outlet.upsert({
    where: { id: 'whitefield-outlet-id' },
    update: {},
    create: {
      id: 'whitefield-outlet-id',
      name: 'Whitefield',
      location: 'Whitefield, Bengaluru',
      organizationId: org.id,
      isActive: true,
    },
  });

  const brands = await Promise.all(
    BRANDS.map((brand) =>
      prisma.brand.upsert({
        where: {
          organizationId_code: { organizationId: org.id, code: brand.code },
        },
        update: { name: brand.name, color: brand.color },
        create: {
          organizationId: org.id,
          name: brand.name,
          code: brand.code,
          color: brand.color,
          isActive: true,
        },
      })
    )
  );
  const brandByCode = new Map(brands.map((b) => [b.code, b]));

  const packagingRows = await Promise.all(
    PACKAGING.map((pkg) => {
      const brand = brandByCode.get(pkg.brandCode);
      if (!brand) throw new Error(`Brand ${pkg.brandCode} not found`);
      const code = normalizePackagingCode(pkg.code);
      return prisma.packaging.upsert({
        where: {
          organizationId_brandId_code: { organizationId: org.id, brandId: brand.id, code },
        },
        update: { name: pkg.name },
        create: {
          organizationId: org.id,
          brandId: brand.id,
          code,
          name: pkg.name,
          isActive: true,
        },
      });
    })
  );
  const packagingByKey = new Map(packagingRows.map((p) => [`${p.brandId}:${p.code}`, p]));

  const stations = await Promise.all(
    STATIONS.map((station) => {
      const normalizedName = normalizeStationName(station.name);
      return prisma.station.upsert({
        where: {
          organizationId_normalizedName: { organizationId: org.id, normalizedName },
        },
        update: { name: station.name },
        create: {
          organizationId: org.id,
          name: station.name,
          normalizedName,
          isActive: true,
        },
      });
    })
  );
  const stationByNormalized = new Map(stations.map((s) => [s.normalizedName, s]));

  const basePreps = await Promise.all(
    BASE_PREPS.map((prep) => {
      const stationNorm = normalizeStationName(prep.station);
      const station = stationByNormalized.get(stationNorm);
      if (!station) throw new Error(`Station ${stationNorm} not found`);
      const normalizedName = normalizeBasePrepName(prep.name);
      return prisma.basePreparation.upsert({
        where: {
          organizationId_normalizedName: { organizationId: org.id, normalizedName },
        },
        update: {
          name: prep.name,
          stationId: station.id,
          batchSize: prep.batchSize,
          holdingTime: prep.holdingTime,
          owner: prep.owner,
          isVeg: prep.isVeg,
        },
        create: {
          organizationId: org.id,
          name: prep.name,
          normalizedName,
          stationId: station.id,
          batchSize: prep.batchSize,
          holdingTime: prep.holdingTime,
          owner: prep.owner,
          isVeg: prep.isVeg,
          isActive: true,
        },
      });
    })
  );
  const basePrepByNormalized = new Map(basePreps.map((bp) => [bp.normalizedName, bp]));

  for (const item of SAMPLE_MENU_ITEMS) {
    const brand = brandByCode.get(item.brandCode);
    if (!brand) throw new Error(`Brand ${item.brandCode} not found`);

    const sku = normalizeSku(item.sku);
    const linkedBases = item.basePreps.map((rawName) => {
      const key = normalizeBasePrepName(rawName);
      const bp = basePrepByNormalized.get(key);
      if (!bp) throw new Error(`Base prep "${rawName}" not found`);
      return bp;
    });

    const isVeg = parseVegMark(item.vegNv);
    const allBasesVeg = linkedBases.every((bp) => bp.isVeg);

    if (isVeg && !allBasesVeg) {
      throw new Error(`R6 violation on ${sku}: marked veg with non-veg base(s)`);
    }
    if (!isVeg && allBasesVeg) {
      console.warn(
        `Warning: ${sku} (${item.dish}) is marked Non-Veg while all linked bases are veg; keeping isLive=false pending chef confirmation.`
      );
    }

    const packaging = item.packagingCode
      ? packagingByKey.get(`${brand.id}:${normalizePackagingCode(item.packagingCode)}`) ?? null
      : null;

    if (item.packagingCode && !packaging) {
      throw new Error(`Packaging "${item.packagingCode}" not found for brand ${item.brandCode}`);
    }

    const priceOwnSite = rupeesToPaise(item.priceOwnSiteRupees);
    const priceApps = item.priceAppsRupees !== null ? rupeesToPaise(item.priceAppsRupees) : null;
    const prepTime = parsePrepTime(item.prepTime);
    const isLive = item.live && Boolean(packaging) && !( !isVeg && allBasesVeg );

    const menuItem = await prisma.menuItem.upsert({
      where: {
        organizationId_brandId_sku: { organizationId: org.id, brandId: brand.id, sku },
      },
      update: {
        name: item.dish,
        priceOwnSite,
        priceApps,
        prepTime,
        packagingId: packaging?.id ?? null,
        isVeg,
        isLive,
      },
      create: {
        organizationId: org.id,
        brandId: brand.id,
        sku,
        name: item.dish,
        priceOwnSite,
        priceApps,
        prepTime,
        packagingId: packaging?.id ?? null,
        isVeg,
        isLive,
        isActive: true,
      },
    });

    for (const bp of linkedBases) {
      await prisma.dishBase.upsert({
        where: {
          menuItemId_basePrepId: { menuItemId: menuItem.id, basePrepId: bp.id },
        },
        update: {},
        create: {
          organizationId: org.id,
          menuItemId: menuItem.id,
          basePrepId: bp.id,
        },
      });
    }

    for (const outlet of [hsrOutlet, whitefieldOutlet]) {
      await prisma.menuItemOutlet.upsert({
        where: {
          menuItemId_outletId: { menuItemId: menuItem.id, outletId: outlet.id },
        },
        update: {},
        create: {
          organizationId: org.id,
          menuItemId: menuItem.id,
          outletId: outlet.id,
          isAvailable: true,
        },
      });
    }

    console.log(
      `Seeded ${sku} (${item.dish}): ₹${priceOwnSite / 100} (${priceOwnSite} paise), prep ${prepTime} min, veg=${isVeg}, live=${isLive}`
    );
  }

  console.log('\nSeed completed.');
  console.log(`- Brands: ${brands.length}, Packaging: ${packagingRows.length}, Stations: ${stations.length}, BasePreps: ${basePreps.length}, Sample MenuItems: ${SAMPLE_MENU_ITEMS.length}`);
}

main()
  .catch((e) => {
    console.error('Error seeding menu:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
