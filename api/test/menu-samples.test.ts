import 'dotenv/config';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { after, before, describe, it } from 'node:test';

process.env.JWT_SECRET ??= 'test-only-secret-that-is-long-enough-1234';

import app from '../src/app';
import { signAccessToken, type Role } from '../src/lib/auth';
import { prisma } from '../src/lib/prisma';

/** Runs the real seed (safe to repeat), then opens the items through the API. */

let server: Server;
const open = async (role?: Role, organizationId = 'bowlful-org-id') => {
  const token = role && signAccessToken({ userId: 'test', organizationId, role, allOutlets: true, outletId: null, station: null });
  const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/menu/samples`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  return { status: res.status, data: ((await res.json()) as any).data as any[] };
};

before(async () => {
  execFileSync('npx', ['tsx', 'src/scripts/seed-menu.ts'], { stdio: 'pipe' });
  await new Promise<void>((resolve) => { server = app.listen(0, '127.0.0.1', () => resolve()); });
});
after(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  await prisma.$disconnect();
});

describe('sample menu items', () => {
  it('every column matches the client file, and the station is the one named there', async () => {
    const { status, data } = await open('ADMINISTRATOR');
    assert.equal(status, 200);
    assert.deepEqual(data.map((i) => [i.sku, i.stations]), [
      ['BO105', ['BIRYANI']],
      ['WR124', ['CURRY']],
      ['DE132', ['CURRY']],
    ]);
    for (const item of data) assert.deepEqual(item.checks.filter((c: any) => !c.matches), []);
  });

  it('shows a price for each outlet, and an outlet can have its own', async () => {
    const where = { menuItem: { sku: 'BO105', organizationId: 'bowlful-org-id' }, outletId: 'whitefield-outlet-id' };
    const { price: before } = await prisma.menuItemOutlet.findFirstOrThrow({ where });
    try {
      await prisma.menuItemOutlet.updateMany({ where, data: { price: 27900 } });
      const item = (await open('HEAD_CHEF')).data[0];
      assert.deepEqual(item.outletPrices.map((o: any) => [o.outletName, o.price, o.isOwnPrice]), [
        ['HSR Layout', 26900, false],
        ['Whitefield', 27900, true],
      ]);
    } finally {
      await prisma.menuItemOutlet.updateMany({ where, data: { price: before } });
    }
  });

  it('reports a difference when the saved item no longer matches the file', async () => {
    const where = { sku: 'WR124', organizationId: 'bowlful-org-id' };
    try {
      await prisma.menuItem.updateMany({ where, data: { priceOwnSite: 21000 } });
      const item = (await open('ADMINISTRATOR')).data[1];
      assert.deepEqual(item.checks.filter((c: any) => !c.matches).map((c: any) => c.column), ['PRICE_OWN_SITE']);
    } finally {
      await prisma.menuItem.updateMany({ where, data: { priceOwnSite: 20900 } });
    }
  });

  it('needs the right login, and shows nothing to another company', async () => {
    assert.equal((await open()).status, 401);
    assert.equal((await open('PACKER')).status, 403);
    assert.deepEqual((await open('ADMINISTRATOR', 'another-company')).data, []);
  });
});
