import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import type { Prisma } from '../src/generated/prisma/client';
import { prisma } from '../src/lib/prisma';

/** Tries to break each rule directly in the database, without going through the API. */

const run = randomUUID().slice(0, 8);
const id = (name: string) => `s-${run}-${name}`;
const A = id('org-a');
const B = id('org-b');
const orgs = { organizationId: { in: [A, B] } };

const user = (name: string, data: Partial<Prisma.UserUncheckedCreateInput>) =>
  prisma.user.create({
    data: { id: id(name), organizationId: A, name, loginId: id(name), passwordHash: '!', role: 'PACKER', ...data },
  });
const dish = (name: string, data: Partial<Prisma.MenuItemUncheckedCreateInput> = {}) =>
  prisma.menuItem.create({
    data: {
      id: id(name), organizationId: A, brandId: id('bo'), sku: name, name, priceOwnSite: 100, prepTime: 10, isVeg: true,
      ...data,
    },
  });
let code = 0;
const order = (name: string, data: Partial<Prisma.OrderUncheckedCreateInput> = {}) =>
  prisma.order.create({
    data: {
      id: id(name), organizationId: A, outletId: id('hsr'), brandId: id('bo'), source: 'WEBSITE', total: 100,
      handoverCode: String(++code).padStart(4, '0'), placedAt: new Date(), promisedAt: new Date(), ...data,
    },
  });
const refused = (promise: Promise<unknown>, rule: RegExp) =>
  assert.rejects(promise, (error: unknown) => {
    const { code, message, meta } = error as { code?: string; message: string; meta?: unknown };
    assert.match(`${code} ${message} ${JSON.stringify(meta)}`, rule);
    return true;
  });

before(async () => {
  await prisma.organization.createMany({ data: [{ id: A, name: 'A' }, { id: B, name: 'B' }] });
  await prisma.outlet.createMany({
    data: [
      { id: id('hsr'), organizationId: A, name: 'HSR' },
      { id: id('wf'), organizationId: A, name: 'Whitefield' },
      { id: id('b-outlet'), organizationId: B, name: 'B' },
    ],
  });
  await prisma.brand.createMany({
    data: [
      { id: id('bo'), organizationId: A, name: 'Bowlful', code: 'BO' },
      { id: id('wr'), organizationId: A, name: 'WrapStreet', code: 'WR' },
      { id: id('b-brand'), organizationId: B, name: 'B', code: 'BO' },
    ],
  });
  await prisma.packaging.createMany({
    data: ['bo', 'wr'].map((b) => ({ id: id(`pack-${b}`), organizationId: A, brandId: id(b), code: 'BOX', name: 'Box' })),
  });
  await prisma.station.createMany({
    data: [A, B].map((org) => ({ id: `${org}-curry`, organizationId: org, name: 'Curry', normalizedName: 'CURRY' })),
  });
  await user('packer', { outletId: id('hsr') });
  await dish('khichdi', { packagingId: id('pack-bo'), isLive: true });
});

after(async () => {
  await prisma.auditLog.deleteMany({ where: orgs });
  await prisma.importRow.deleteMany({ where: orgs });
  await prisma.importRun.deleteMany({ where: orgs });
  await prisma.handoverAttempt.deleteMany({ where: orgs });
  await prisma.handover.deleteMany({ where: orgs });
  await prisma.packedItem.deleteMany({ where: orgs });
  await prisma.ticket.deleteMany({ where: orgs });
  await prisma.orderLine.deleteMany({ where: orgs });
  await prisma.order.deleteMany({ where: orgs });
  await prisma.menuItem.deleteMany({ where: orgs });
  await prisma.packaging.deleteMany({ where: orgs });
  await prisma.user.deleteMany({ where: orgs });
  await prisma.station.deleteMany({ where: orgs });
  await prisma.brand.deleteMany({ where: orgs });
  await prisma.outlet.deleteMany({ where: orgs });
  await prisma.organization.deleteMany({ where: { id: { in: [A, B] } } });
  await prisma.$disconnect();
});

describe('database rules', () => {
  it('every table has a company, every link includes it, and nothing is deleted by a link', async () => {
    const noCompany = await prisma.$queryRaw<{ name: string }[]>`
      SELECT t.table_name AS name FROM information_schema.tables t
      WHERE t.table_schema = current_schema() AND t.table_type = 'BASE TABLE'
        AND t.table_name NOT IN ('Organization', '_prisma_migrations')
        AND NOT EXISTS (
          SELECT 1 FROM information_schema.columns c
          WHERE c.table_schema = t.table_schema AND c.table_name = t.table_name
            AND c.column_name = 'organizationId' AND c.is_nullable = 'NO')`;
    assert.deepEqual(noCompany, []);

    const badLinks = await prisma.$queryRaw<{ name: string }[]>`
      SELECT k.conname::text AS name FROM pg_constraint k
      WHERE k.contype = 'f' AND k.connamespace = current_schema()::regnamespace
        AND (k.confdeltype <> 'r' OR NOT EXISTS (
          SELECT 1 FROM pg_attribute a
          WHERE a.attrelid = k.conrelid AND a.attnum = ANY (k.conkey) AND a.attname = 'organizationId'))`;
    assert.deepEqual(badLinks, []);
  });

  it('refuses links to another company, kitchen or brand', async () => {
    await refused(order('x1', { outletId: id('b-outlet') }), /P2003/);
    await refused(order('x2', { brandId: id('b-brand') }), /P2003/);
    await refused(user('x3', { outletId: id('b-outlet') }), /P2003/);
    await refused(user('x4', { role: 'STATION', outletId: id('hsr'), stationId: `${B}-curry` }), /P2003/);
    await refused(dish('x5', { packagingId: id('pack-wr') }), /P2003/); // WrapStreet box on a Bowlful dish

    await order('hsr-order');
    await refused(
      prisma.ticket.create({
        data: { organizationId: A, outletId: id('wf'), orderId: id('hsr-order'), stationId: `${A}-curry` },
      }),
      /P2003/
    );
  });

  it('refuses a dish with a wrong price or time, or on sale without packaging', async () => {
    await refused(dish('x6', { isLive: true }), /MenuItem_live_check/);
    await refused(dish('x7', { priceOwnSite: -1 }), /MenuItem_prices_check/);
    await refused(dish('x8', { prepTime: 0 }), /MenuItem_prepTime_check/);
    await dish('no-packaging-off-sale');
  });

  it('keeps role, kitchen and station together', async () => {
    await refused(user('x9', { role: 'PACKER', allOutlets: true }), /User_kitchen_check/);
    await refused(user('x10', { role: 'PACKER' }), /User_kitchen_check/);
    await refused(user('x11', { role: 'STATION', outletId: id('hsr') }), /User_station_check/);
    await refused(user('x12', { outletId: id('hsr'), loginId: `${id('X')}-UPPER` }), /User_loginId_check/);
    await user('chef', { role: 'HEAD_CHEF', allOutlets: true });
    await user('curry', { role: 'STATION', outletId: id('hsr'), stationId: `${A}-curry` });
  });

  it('refuses the same app order twice, in any spelling', async () => {
    const app = { source: 'APP', appName: 'APP_1', appOrderNo: 'SW-88213' } as const;
    await order('app-1', app);
    await refused(order('x13', app), /P2002/);
    await refused(order('x14', { ...app, appOrderNo: 'sw-88213' }), /Order_app_spelling_check/);
    await refused(order('x15', { ...app, appName: 'App 1' }), /Order_app_spelling_check/);
    await refused(order('x16', { source: 'APP' }), /Order_app_check/);
    await order('app-2', { ...app, appName: 'APP_2' }); // the same number in the other app is fine
  });

  it('a cancelled order needs a reason, and OTHER needs a note', async () => {
    await refused(order('x17', { status: 'CANCELLED' }), /Order_cancel_check/);
    await refused(order('x18', { status: 'CANCELLED', cancelReason: 'OTHER', cancelNote: ' ' }), /Order_cancel_check/);
    await refused(order('x19', { cancelReason: 'GUEST' }), /Order_cancel_check/);
    await order('cancelled', { status: 'CANCELLED', cancelReason: 'GUEST' });
  });

  it('packs each unit once, and locks after three wrong codes', async () => {
    await order('pack');
    await prisma.orderLine.create({
      data: {
        id: id('line'), organizationId: A, orderId: id('pack'), menuItemId: id('khichdi'), dishNameAtOrder: 'x',
        isVegAtOrder: true, quantity: 2, unitPrice: 50, lineTotal: 100,
      },
    });
    const scan = (unitNumber: number) =>
      prisma.packedItem.create({
        data: { organizationId: A, orderLineId: id('line'), unitNumber, scannedBy: id('packer') },
      });
    await scan(1);
    await refused(scan(1), /P2002/);
    await scan(2);

    const key = { id: id('handover') };
    await prisma.handover.create({ data: { ...key, organizationId: A, orderId: id('pack'), readyAt: new Date() } });
    const change = (data: Prisma.HandoverUncheckedUpdateInput) => prisma.handover.update({ where: key, data });
    await refused(change({ wrongAttempts: 3 }), /Handover_lock_check/);
    await change({ wrongAttempts: 3, lockedAt: new Date() });
    await refused(change({ handedOverAt: new Date() }), /Handover_lock_check/);
    await change({ wrongAttempts: 0, lockedAt: null });
    await change({ handedOverAt: new Date() });
  });

  it('runs one import at a time and reports each row once', async () => {
    const start = (name: string) =>
      prisma.importRun.create({
        data: {
          id: id(name), organizationId: A, mode: 'TRIAL', fileName: 'menu.xlsx', fileSha256: 'x', startedBy: id('packer'),
        },
      });
    await start('import-1');
    await refused(start('import-2'), /P2002/);
    const row = { organizationId: A, runId: id('import-1'), sheet: 'ALL_BRANDS', key: 'BO111', outcome: 'LOADED' } as const;
    await prisma.importRow.create({ data: { ...row, rowNumber: 2 } });
    await refused(prisma.importRow.create({ data: { ...row, rowNumber: 2 } }), /P2002/);
    await refused(prisma.importRow.create({ data: row }), /ImportRow_rowNumber_check/);
    await prisma.importRun.update({ where: { id: id('import-1') }, data: { status: 'DONE' } });
    await start('import-2');
  });
});
