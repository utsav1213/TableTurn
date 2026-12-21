/**
 * Seed script to load menu data for Bowlful Kitchens
 * This script loads the brands, stations, base preparations, and menu items
 * based on the Excel file provided in the BRD
 */

import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is not configured');
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

// Sample data from the BOWLFUL-BRANDS-MENU-09DEC.xlsx file
const BRANDS = [
  { name: 'Bowlful', code: 'BO', color: '#FF6B35' },
  { name: 'WrapStreet', code: 'WR', color: '#4ECDC4' },
  { name: 'Desi Dabba', code: 'DE', color: '#FFD93D' },
];

const STATIONS = [
  { name: 'Curry station', normalized: 'CURRY' },
  { name: 'Wok station', normalized: 'WOK' },
  { name: 'Tawa station', normalized: 'TAWA' },
  { name: 'Biryani', normalized: 'BIRYANI' },
  { name: 'Grill', normalized: 'GRILL' },
  { name: 'Fryer', normalized: 'FRY' },
  { name: 'Cold/Assembly', normalized: 'COLD' },
];

const BASE_PREPS = [
  { name: 'Butter chicken gravy', station: 'CURRY', batchSize: null, holdingTime: '6 hrs', owner: 'Joseph', isVeg: false },
  { name: 'Rajma', station: 'CURRY', batchSize: '3 kg batch', holdingTime: '8 hours', owner: 'Joseph', isVeg: true },
  { name: 'Chole', station: 'CURRY', batchSize: '20 portions', holdingTime: null, owner: 'Asif', isVeg: true },
  { name: 'Kadai masala', station: 'CURRY', batchSize: '4 kg', holdingTime: null, owner: null, isVeg: false },
  { name: 'Makhani gravy', station: 'CURRY', batchSize: '5kg', holdingTime: '6 hrs', owner: 'Joseph', isVeg: true },
  { name: 'Dal khichdi', station: 'CURRY', batchSize: '4 kg', holdingTime: '6 hrs', owner: 'Ravi', isVeg: true },
  { name: 'Egg curry', station: 'CURRY', batchSize: null, holdingTime: '8 hours', owner: null, isVeg: false },
  { name: 'Chicken biryani', station: 'BIRYANI', batchSize: '20 portions', holdingTime: '6 hrs', owner: 'Ravi', isVeg: false },
  { name: 'Veg biryani', station: 'BIRYANI', batchSize: '4 kg', holdingTime: '1 day', owner: 'Joseph', isVeg: true },
  { name: 'Chicken sukka', station: 'TAWA', batchSize: '4 kg', holdingTime: null, owner: 'Ravi', isVeg: false },
  { name: 'Egg bhurji', station: 'TAWA', batchSize: '20 portions', holdingTime: null, owner: null, isVeg: false },
  { name: 'Chilli paneer', station: 'WOK', batchSize: null, holdingTime: '1 day', owner: null, isVeg: true },
  { name: 'Pepper masala', station: 'WOK', batchSize: '5kg', holdingTime: '4h', owner: 'Asif', isVeg: true },
  { name: 'Schezwan sauce', station: 'WOK', batchSize: '4 kg', holdingTime: '1 day', owner: null, isVeg: true },
  { name: 'Thai green curry', station: 'WOK', batchSize: null, holdingTime: '1 day', owner: 'Joseph', isVeg: false },
  { name: 'Paneer tikka', station: 'GRILL', batchSize: '5kg', holdingTime: '8 hours', owner: 'Joseph', isVeg: true },
  { name: 'Peri peri chicken', station: 'GRILL', batchSize: '5kg', holdingTime: null, owner: 'Ravi', isVeg: false },
  { name: 'Fries', station: 'FRY', batchSize: '3 kg batch', holdingTime: null, owner: null, isVeg: true },
  { name: 'Aloo tikki', station: 'FRY', batchSize: '5kg', holdingTime: '1 day', owner: 'Ravi', isVeg: true },
  { name: 'Falafel', station: 'FRY', batchSize: '4 kg', holdingTime: '8 hours', owner: null, isVeg: true },
  { name: 'Curd rice', station: 'COLD', batchSize: '5kg', holdingTime: null, owner: 'Ravi', isVeg: true },
  { name: 'Dessert', station: 'COLD', batchSize: '5kg', holdingTime: '1 day', owner: 'Joseph', isVeg: true },
  { name: 'Beverage', station: 'COLD', batchSize: null, holdingTime: null, owner: 'Asif', isVeg: true },
  { name: 'Thali assembly', station: 'CURRY', batchSize: '4 kg', holdingTime: '8 hours', owner: 'Asif', isVeg: true },
];

// Three sample menu items (as requested in the task)
const SAMPLE_MENU_ITEMS = [
  {
    brand: 'BO',
    sku: 'BO105',
    dish: 'Chicken Biryani Bowl',
    priceOwnSite: 269,
    priceApps: 282,
    basePrep: 'Chicken biryani',
    station: 'BIRYANI',
    prepTime: 12,
    packaging: 'bowl 750ml',
    vegNv: 'non veg',
    live: true,
  },
  {
    brand: 'WR',
    sku: 'WR124',
    dish: 'Kadai Chicken Wrap',
    priceOwnSite: 209,
    priceApps: 219,
    basePrep: 'Kadai masala',
    station: 'Curry station',
    prepTime: 12,
    packaging: 'WS-FOIL',
    vegNv: 'Non-Veg',
    live: true,
  },
  {
    brand: 'DE',
    sku: 'DE132',
    dish: 'Rajma Chawal Dabba',
    priceOwnSite: 179,
    priceApps: 188,
    basePrep: 'Rajma',
    station: 'Curry station',
    prepTime: 12,
    packaging: null,
    vegNv: 'Non-Veg',
    live: false,
  },
];

async function main() {
  console.log('🌱 Starting menu seed...\n');

  // 1. Create or get organization
  console.log('1️⃣ Creating organization...');
  const org = await prisma.organization.upsert({
    where: { id: 'bowlful-org-id' },
    update: {},
    create: {
      id: 'bowlful-org-id',
      name: 'Bowlful Kitchens Pvt. Ltd.',
    },
  });
  console.log(`✅ Organization: ${org.name} (${org.id})\n`);

  // 2. Create outlets
  console.log('2️⃣ Creating outlets...');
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
  console.log(`✅ Outlets: ${hsrOutlet.name}, ${whitefieldOutlet.name}\n`);

  // 3. Create brands
  console.log('3️⃣ Creating brands...');
  const brands = await Promise.all(
    BRANDS.map((brand) =>
      prisma.brand.upsert({
        where: { code: brand.code },
        update: { name: brand.name, color: brand.color },
        create: {
          name: brand.name,
          code: brand.code,
          color: brand.color,
          organizationId: org.id,
          isActive: true,
        },
      })
    )
  );
  console.log(`✅ Created ${brands.length} brands: ${brands.map((b) => b.name).join(', ')}\n`);

  // 4. Create stations
  console.log('4️⃣ Creating stations...');
  const stations = await Promise.all(
    STATIONS.map((station) =>
      prisma.station.upsert({
        where: {
          organizationId_normalizedName: {
            organizationId: org.id,
            normalizedName: station.normalized,
          },
        },
        update: { name: station.name },
        create: {
          name: station.name,
          normalizedName: station.normalized,
          organizationId: org.id,
          isActive: true,
        },
      })
    )
  );
  console.log(`✅ Created ${stations.length} stations: ${stations.map((s) => s.name).join(', ')}\n`);

  // 5. Create base preparations
  console.log('5️⃣ Creating base preparations...');
  const basePreps = await Promise.all(
    BASE_PREPS.map(async (prep) => {
      const station = stations.find((s) => s.normalizedName === prep.station);
      if (!station) {
        throw new Error(`Station ${prep.station} not found`);
      }

      return prisma.basePreparation.upsert({
        where: {
          organizationId_name: {
            organizationId: org.id,
            name: prep.name,
          },
        },
        update: {
          stationId: station.id,
          batchSize: prep.batchSize,
          holdingTime: prep.holdingTime,
          owner: prep.owner,
          isVeg: prep.isVeg,
        },
        create: {
          name: prep.name,
          stationId: station.id,
          batchSize: prep.batchSize,
          holdingTime: prep.holdingTime,
          owner: prep.owner,
          isVeg: prep.isVeg,
          organizationId: org.id,
        },
      });
    })
  );
  console.log(`✅ Created ${basePreps.length} base preparations\n`);

  // 6. Create sample menu items
  console.log('6️⃣ Creating sample menu items...');
  const menuItems = await Promise.all(
    SAMPLE_MENU_ITEMS.map(async (item) => {
      const brand = brands.find((b) => b.code === item.brand);
      const basePrep = basePreps.find((bp) => bp.name === item.basePrep);

      if (!brand) throw new Error(`Brand ${item.brand} not found`);
      if (!basePrep) throw new Error(`Base prep ${item.basePrep} not found`);

      const isVeg = item.vegNv.toLowerCase().includes('veg') && !item.vegNv.toLowerCase().includes('non');

      const menuItem = await prisma.menuItem.upsert({
        where: { sku: item.sku },
        update: {
          name: item.dish,
          brandId: brand.id,
          basePrepId: basePrep.id,
          priceOwnSite: item.priceOwnSite,
          priceApps: item.priceApps,
          prepTime: item.prepTime,
          packaging: item.packaging,
          isVeg,
          isLive: item.live,
        },
        create: {
          sku: item.sku,
          name: item.dish,
          brandId: brand.id,
          basePrepId: basePrep.id,
          priceOwnSite: item.priceOwnSite,
          priceApps: item.priceApps,
          prepTime: item.prepTime,
          packaging: item.packaging,
          isVeg,
          isLive: item.live,
          organizationId: org.id,
        },
      });

      // Assign to both outlets
      await prisma.menuItemOutlet.upsert({
        where: {
          menuItemId_outletId: {
            menuItemId: menuItem.id,
            outletId: hsrOutlet.id,
          },
        },
        update: {},
        create: {
          menuItemId: menuItem.id,
          outletId: hsrOutlet.id,
          isAvailable: true,
        },
      });

      await prisma.menuItemOutlet.upsert({
        where: {
          menuItemId_outletId: {
            menuItemId: menuItem.id,
            outletId: whitefieldOutlet.id,
          },
        },
        update: {},
        create: {
          menuItemId: menuItem.id,
          outletId: whitefieldOutlet.id,
          isAvailable: true,
        },
      });

      return menuItem;
    })
  );
  console.log(`✅ Created ${menuItems.length} menu items:\n`);
  
  menuItems.forEach((item, idx) => {
    const sampleItem = SAMPLE_MENU_ITEMS[idx];
    console.log(`   ${item.sku}: ${item.name}`);
    console.log(`      Brand: ${sampleItem.brand}, Station: ${sampleItem.station}`);
    console.log(`      Price: ₹${item.priceOwnSite} (own site), ₹${item.priceApps || 'N/A'} (apps)`);
    console.log(`      Prep time: ${item.prepTime} min, Veg: ${item.isVeg ? 'Yes' : 'No'}, Live: ${item.isLive ? 'Yes' : 'No'}\n`);
  });

  console.log('✅ Menu seed completed successfully!');
  console.log('\n📊 Summary:');
  console.log(`   - Organization: 1`);
  console.log(`   - Outlets: 2`);
  console.log(`   - Brands: ${brands.length}`);
  console.log(`   - Stations: ${stations.length}`);
  console.log(`   - Base Preparations: ${basePreps.length}`);
  console.log(`   - Menu Items: ${menuItems.length}`);
}

main()
  .catch((e) => {
    console.error('❌ Error seeding menu:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
