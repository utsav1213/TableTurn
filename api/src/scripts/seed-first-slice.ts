/**
 * Adds the one test dish of the first slice: Dal Khichdi Bowl (BO111) at HSR Layout.
 * Running it again changes nothing. This is NOT the client's menu load (D-009).
 */
import 'dotenv/config';
import { prisma } from '../lib/prisma';

async function main() {
  const organizationId = 'bowlful-org-id'; // the same ids as seed-menu.ts
  const outletId = 'hsr-outlet-id';

  await prisma.organization.upsert({
    where: { id: organizationId },
    update: {},
    create: { id: organizationId, name: 'Bowlful Kitchens Pvt. Ltd.' },
  });
  await prisma.outlet.upsert({
    where: { id: outletId },
    update: {},
    create: { id: outletId, organizationId, name: 'HSR Layout' },
  });
  const brand = await prisma.brand.upsert({
    where: { organizationId_code: { organizationId, code: 'BO' } },
    update: {},
    create: { organizationId, name: 'Bowlful', code: 'BO', color: '#FF6B35' }, // colour not confirmed by the client
  });
  const packaging = await prisma.packaging.upsert({
    where: { organizationId_brandId_code: { organizationId, brandId: brand.id, code: 'BWL-750' } },
    update: {},
    create: { organizationId, brandId: brand.id, code: 'BWL-750', name: '750ml Bowl' },
  });
  const station = await prisma.station.upsert({
    where: { organizationId_normalizedName: { organizationId, normalizedName: 'CURRY' } },
    update: {},
    create: { organizationId, name: 'Curry station', normalizedName: 'CURRY' },
  });
  const basePrep = await prisma.basePreparation.upsert({
    where: { organizationId_normalizedName: { organizationId, normalizedName: 'dal khichdi' } },
    update: {},
    create: { organizationId, name: 'Dal khichdi', normalizedName: 'dal khichdi', stationId: station.id, isVeg: true },
  });
  const dish = await prisma.menuItem.upsert({
    where: { organizationId_brandId_sku: { organizationId, brandId: brand.id, sku: 'BO111' } },
    update: {},
    create: {
      organizationId,
      brandId: brand.id,
      sku: 'BO111',
      name: 'Dal Khichdi Bowl',
      priceOwnSite: 16900,
      priceApps: 17900,
      prepTime: 12,
      packagingId: packaging.id,
      isVeg: true,
      isLive: true,
    },
  });
  await prisma.dishBase.upsert({
    where: { menuItemId_basePrepId: { menuItemId: dish.id, basePrepId: basePrep.id } },
    update: {},
    create: { organizationId, menuItemId: dish.id, basePrepId: basePrep.id },
  });
  await prisma.menuItemOutlet.upsert({
    where: { menuItemId_outletId: { menuItemId: dish.id, outletId } },
    update: {},
    create: { organizationId, menuItemId: dish.id, outletId },
  });

  // The person behind "npm run dev:token". Nobody can sign in with "!", because it is not a password hash.
  await prisma.user.upsert({
    where: { id: 'dev-curry-hsr' },
    update: {},
    create: {
      id: 'dev-curry-hsr',
      organizationId,
      name: 'Curry screen (local testing)',
      loginId: 'dev.curry.hsr',
      passwordHash: '!',
      role: 'STATION',
      outletId,
      stationId: station.id,
    },
  });

  console.log(JSON.stringify({ outletId, brandId: brand.id, dishId: dish.id }, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
