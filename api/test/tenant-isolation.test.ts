import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import { after, before, describe, it } from 'node:test';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';
import { AppError } from '../src/modules/menu/menu.errors';
import { getTodayIstDate } from '../src/modules/menu/menu.normalizers';
import { MenuService } from '../src/modules/menu/menu.service';

const runId = randomUUID().slice(0, 8);
const orgAId = `test-org-a-${runId}`;
const orgBId = `test-org-b-${runId}`;
const hsrAId = `test-hsr-a-${runId}`;
const wfAId = `test-wf-a-${runId}`;
const outBId = `test-out-b-${runId}`;
const leadId = `test-lead-${runId}`;

const menuService = new MenuService(prisma);

let server: Server;
let baseUrl: string;
let prevDevHeaderEnv: string | undefined;

let gravyId: string;
let dalId: string;
let bowlfulAId: string;
let wrapStreetAId: string;
let bcBowlId: string;
let bcWrapId: string;
let dalBowlId: string;

async function cleanupTestOrgs() {
  const orgIds = [orgAId, orgBId];
  await prisma.menuItemOutlet.deleteMany({ where: { organizationId: { in: orgIds } } });
  await prisma.dishBase.deleteMany({ where: { organizationId: { in: orgIds } } });
  await prisma.thaliRule.deleteMany({ where: { organizationId: { in: orgIds } } });
  await prisma.outletBaseStatus.deleteMany({ where: { organizationId: { in: orgIds } } });
  await prisma.outletBrand.deleteMany({ where: { organizationId: { in: orgIds } } });
  await prisma.menuItem.deleteMany({ where: { organizationId: { in: orgIds } } });
  await prisma.packaging.deleteMany({ where: { organizationId: { in: orgIds } } });
  await prisma.basePreparation.deleteMany({ where: { organizationId: { in: orgIds } } });
  await prisma.station.deleteMany({ where: { organizationId: { in: orgIds } } });
  await prisma.brand.deleteMany({ where: { organizationId: { in: orgIds } } });
  await prisma.user.deleteMany({ where: { organizationId: { in: orgIds } } });
  await prisma.outlet.deleteMany({ where: { organizationId: { in: orgIds } } });
  await prisma.organization.deleteMany({ where: { id: { in: orgIds } } });
}

before(async () => {
  prevDevHeaderEnv = process.env.ALLOW_DEV_TENANT_HEADER;
  delete process.env.ALLOW_DEV_TENANT_HEADER;

  await prisma.organization.createMany({
    data: [
      { id: orgAId, name: 'Test Kitchen A' },
      { id: orgBId, name: 'Test Kitchen B' },
    ],
  });

  await prisma.outlet.createMany({
    data: [
      { id: hsrAId, organizationId: orgAId, name: 'HSR Test' },
      { id: wfAId, organizationId: orgAId, name: 'Whitefield Test' },
      { id: outBId, organizationId: orgBId, name: 'Other Co Outlet' },
    ],
  });

  await prisma.user.create({
    data: {
      id: leadId, organizationId: orgAId, name: 'Lead', loginId: leadId, passwordHash: '!',
      role: 'SHIFT_LEAD', outletId: hsrAId,
    },
  });

  const bowlfulA = await menuService.createBrand(orgAId, { name: 'Bowlful', code: 'BO', color: '#FF6B35' });
  const wrapStreetA = await menuService.createBrand(orgAId, { name: 'WrapStreet', code: 'WR', color: '#4ECDC4' });
  bowlfulAId = bowlfulA.id;
  wrapStreetAId = wrapStreetA.id;

  // Same brand code in a second company must succeed (tenant-scoped uniqueness)
  await menuService.createBrand(orgBId, { name: 'Other Bowl Co', code: 'BO', color: '#112233' });

  await menuService.createPackaging(orgAId, { brandCode: 'BO', code: 'BWL-750', name: '750ml Bowl' });
  await menuService.createPackaging(orgAId, { brandCode: 'WR', code: 'WS-FOIL', name: 'Foil & Bag' });
  await menuService.createPackaging(orgBId, { brandCode: 'BO', code: 'BWL-750', name: 'Other Bowl' });

  // Station alias normalization: "Gravy" and "Curry station" resolve to same CURRY station
  const gravy = await menuService.createBasePrep(orgAId, {
    name: 'Butter chicken gravy',
    stationName: 'Gravy',
    isVeg: false,
  });
  const dal = await menuService.createBasePrep(orgAId, {
    name: 'Dal',
    stationName: 'Curry station',
    isVeg: true,
  });
  assert.equal(gravy.stationId, dal.stationId);
  gravyId = gravy.id;
  dalId = dal.id;

  const otherBase = await menuService.createBasePrep(orgBId, {
    name: 'Other Veg Base',
    stationName: 'Curry',
    isVeg: true,
  });
  assert.ok(otherBase.id);

  // Same SKU in Org A and Org B must succeed
  const bcBowl = await menuService.createMenuItem(orgAId, {
    sku: 'BO101',
    name: 'Butter Chicken Rice Bowl',
    brandCode: 'BO',
    basePrepNames: ['BUTTER CHICKEN GRAVY'], // case-insensitive match
    priceOwnSite: 24900,
    priceApps: 26100,
    prepTime: 12,
    packagingCode: 'bowl 750ml', // alias -> BWL-750
    isVeg: false,
    isLive: true,
  });
  bcBowlId = bcBowl.id;

  const bcWrap = await menuService.createMenuItem(orgAId, {
    sku: 'WR116',
    name: 'Butter Chicken Wrap',
    brandCode: 'WR',
    basePrepNames: ['butter chicken gravy'],
    priceOwnSite: 19900,
    priceApps: 20900,
    prepTime: 12,
    packagingCode: 'foil+bag', // alias -> WS-FOIL
    isVeg: false,
    isLive: true,
  });
  bcWrapId = bcWrap.id;

  const dalBowl = await menuService.createMenuItem(orgAId, {
    sku: 'BO111',
    name: 'Dal Bowl',
    brandCode: 'BO',
    basePrepNames: ['DAL'],
    priceOwnSite: 16900,
    prepTime: 12,
    packagingCode: 'BWL750',
    isVeg: true,
    isLive: true,
  });
  dalBowlId = dalBowl.id;

  await menuService.createMenuItem(orgBId, {
    sku: 'BO101',
    name: 'Org B Dish',
    brandCode: 'BO',
    basePrepNames: ['other veg base'],
    priceOwnSite: 15000,
    prepTime: 10,
    packagingCode: 'BWL-750',
    isVeg: true,
    isLive: true,
  });

  await menuService.assignMenuItemToOutlet(orgAId, bcBowlId, hsrAId);
  await menuService.assignMenuItemToOutlet(orgAId, bcBowlId, wfAId);
  await menuService.assignMenuItemToOutlet(orgAId, bcWrapId, hsrAId);
  await menuService.assignMenuItemToOutlet(orgAId, bcWrapId, wfAId);
  await menuService.assignMenuItemToOutlet(orgAId, dalBowlId, hsrAId);
  await menuService.assignMenuItemToOutlet(orgAId, dalBowlId, wfAId);

  server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (prevDevHeaderEnv === undefined) {
    delete process.env.ALLOW_DEV_TENANT_HEADER;
  } else {
    process.env.ALLOW_DEV_TENANT_HEADER = prevDevHeaderEnv;
  }

  await new Promise<void>((resolve) => server.close(() => resolve()));
  await cleanupTestOrgs();
  await prisma.$disconnect();
});

describe('tenant isolation, business rules, and Annexure A endpoints', () => {
  it('prevents cross-tenant reads, updates, and outlet links (R3, A.2)', async () => {
    const crossRead = await menuService.getMenuItemBySku(orgBId, 'WR116');
    assert.equal(crossRead, null);

    await assert.rejects(
      () => menuService.assignMenuItemToOutlet(orgBId, bcBowlId, outBId),
      (err: unknown) => err instanceof AppError && err.statusCode === 404
    );

    await assert.rejects(
      () => menuService.getOutletMenu(hsrAId, { authOrganizationId: orgBId }),
      (err: unknown) => err instanceof AppError && err.statusCode === 404
    );

    await assert.rejects(
      () => menuService.setOutletBaseSoldOut(orgBId, hsrAId, gravyId, true),
      (err: unknown) => err instanceof AppError && err.statusCode === 404
    );
  });

  it('rejects duplicate SKU within same org and brand (409)', async () => {
    await assert.rejects(
      () =>
        menuService.createMenuItem(orgAId, {
          sku: 'BO101',
          name: 'Duplicate Bowl',
          brandCode: 'BO',
          basePrepNames: ['dal'],
          priceOwnSite: 12000,
          prepTime: 10,
          packagingCode: 'BWL-750',
          isVeg: true,
          isLive: true,
        }),
      (err: unknown) => err instanceof AppError && err.statusCode === 409
    );
  });

  it('enforces R6 veg rule across service (multi-base) AND PostgreSQL triggers', async () => {
    // Service check: mixed veg + non-veg base cannot be marked veg
    await assert.rejects(
      () =>
        menuService.createMenuItem(orgAId, {
          sku: 'BO999',
          name: 'Fake Veg Thali',
          brandCode: 'BO',
          basePrepNames: ['dal', 'butter chicken gravy'],
          priceOwnSite: 29900,
          prepTime: 18,
          packagingCode: 'BWL-750',
          isVeg: true,
          isLive: false,
        }),
      (err: unknown) => err instanceof AppError && err.statusCode === 422 && err.code === 'VEG_RULE_VIOLATION'
    );

    // Non-veg dish with all-veg bases cannot go live without confirmation
    await assert.rejects(
      () =>
        menuService.createMenuItem(orgAId, {
          sku: 'BO998',
          name: 'Unconfirmed Dal',
          brandCode: 'BO',
          basePrepNames: ['dal'],
          priceOwnSite: 15000,
          prepTime: 10,
          packagingCode: 'BWL-750',
          isVeg: false,
          isLive: true,
        }),
      (err: unknown) => err instanceof AppError && err.statusCode === 422
    );

    // Missing packaging cannot go live
    await assert.rejects(
      () =>
        menuService.createMenuItem(orgAId, {
          sku: 'BO997',
          name: 'Unpackaged Dal',
          brandCode: 'BO',
          basePrepNames: ['dal'],
          priceOwnSite: 15000,
          prepTime: 10,
          isVeg: true,
          isLive: true,
        }),
      (err: unknown) => err instanceof AppError && err.statusCode === 422 && err.code === 'PACKAGING_REQUIRED_FOR_LIVE'
    );

    // Raw SQL trigger check: even bypassing the service, DB rejects setting isVeg=true
    await assert.rejects(
      () => prisma.$executeRaw`UPDATE "MenuItem" SET "isVeg" = true WHERE id = ${bcBowlId}`,
      /VEG_RULE_VIOLATION/
    );

    // Raw SQL trigger check: attaching non-veg base to a veg dish fails
    await assert.rejects(
      () =>
        prisma.dishBase.create({
          data: { organizationId: orgAId, menuItemId: dalBowlId, basePrepId: gravyId },
        }),
      /VEG_RULE_VIOLATION/
    );
  });

  it('cascades base flip from veg -> non-veg onto linked dishes', async () => {
    const tempBase = await menuService.createBasePrep(orgAId, {
      name: 'Temp Gravy',
      stationName: 'Curry',
      isVeg: true,
    });
    const tempDish = await menuService.createMenuItem(orgAId, {
      sku: 'BO777',
      name: 'Temp Veg Bowl',
      brandCode: 'BO',
      basePrepNames: ['temp gravy'],
      priceOwnSite: 18000,
      prepTime: 10,
      packagingCode: 'BWL-750',
      isVeg: true,
      isLive: true,
    });
    assert.equal(tempDish.isVeg, true);

    const res = await menuService.updateBasePrepVeg(orgAId, tempBase.id, false);
    assert.equal(res.affectedDishCount, 1);

    const refreshed = await menuService.getMenuItemBySku(orgAId, 'BO777');
    assert.equal(refreshed?.isVeg, false);
  });

  it('marks base sold out per kitchen (R21, R22, D-004) without affecting the other kitchen', async () => {
    const result = await menuService.setOutletBaseSoldOut(orgAId, hsrAId, gravyId, true, leadId);
    assert.equal(result.appItemsToUpdate.length, 2);

    const hsrMenu = await menuService.getOutletMenu(hsrAId);
    assert.deepEqual(
      hsrMenu.map((d) => d.sku),
      ['BO111']
    );

    // Whitefield MUST still serve both Butter Chicken dishes
    const wfMenu = await menuService.getOutletMenu(wfAId);
    assert.deepEqual(
      wfMenu.map((d) => d.sku).sort(),
      ['BO101', 'BO111', 'WR116']
    );

    // Restore gravy at HSR
    await menuService.setOutletBaseSoldOut(orgAId, hsrAId, gravyId, false, leadId);
  });

  it('stops a brand for today at one kitchen only (R2)', async () => {
    const todayStr = getTodayIstDate().toISOString().slice(0, 10);
    await menuService.setOutletBrandStopped(orgAId, hsrAId, wrapStreetAId, todayStr);

    const hsrMenu = await menuService.getOutletMenu(hsrAId);
    assert.ok(hsrMenu.every((d) => d.brand.id !== wrapStreetAId));
    assert.ok(hsrMenu.some((d) => d.brand.id === bowlfulAId));

    const wfMenu = await menuService.getOutletMenu(wfAId);
    assert.ok(wfMenu.some((d) => d.brand.id === wrapStreetAId));

    await menuService.setOutletBrandStopped(orgAId, hsrAId, wrapStreetAId, null);
  });

  it('enforces onDelete: Restrict so records cannot be cascade-deleted (§11.6)', async () => {
    await assert.rejects(() => prisma.organization.delete({ where: { id: orgAId } }));
    await assert.rejects(() => prisma.basePreparation.delete({ where: { id: dalId } }));
  });

  it('serves Annexure A.3 routes and fails closed on staff routes without auth', async () => {
    const healthRes = await fetch(`${baseUrl}/api/v1/health`);
    assert.equal(healthRes.status, 200);

    const guestRes = await fetch(`${baseUrl}/api/v1/outlets/${hsrAId}/menu?brand=BO`);
    assert.equal(guestRes.status, 200);
    const guestJson = (await guestRes.json()) as { success: boolean; data: { sku: string }[] };
    assert.equal(guestJson.success, true);
    assert.deepEqual(
      guestJson.data.map((d) => d.sku).sort(),
      ['BO101', 'BO111']
    );
    // Guests never receive app prices, bases or packaging
    assert.deepEqual(Object.keys(guestJson.data[0]).sort(), ['brand', 'id', 'isVeg', 'name', 'prepMinutes', 'price', 'sku']);

    const unknownOutletRes = await fetch(`${baseUrl}/api/v1/outlets/nonexistent-id/menu`);
    assert.equal(unknownOutletRes.status, 404);

    const unknownBrandRes = await fetch(`${baseUrl}/api/v1/outlets/${hsrAId}/menu?brand=NOPE`);
    assert.equal(unknownBrandRes.status, 404);

    // Staff endpoint MUST fail closed with 401 when no auth context exists
    const unauthRes = await fetch(`${baseUrl}/api/v1/menu/items?organizationId=${orgAId}`, {
      headers: { 'X-Organization-Id': orgAId },
    });
    assert.equal(unauthRes.status, 401);
  });
});
