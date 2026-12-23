import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { io, type Socket } from 'socket.io-client';

process.env.JWT_SECRET ??= 'test-only-secret-that-is-long-enough-1234';

import app from '../src/app';
import { signAccessToken, type StaffAuth } from '../src/lib/auth';
import { prisma } from '../src/lib/prisma';
import { getTodayIstDate } from '../src/modules/menu/menu.normalizers';
import { startRealtime } from '../src/realtime';

const run = randomUUID().slice(0, 8);
const id = (name: string) => `t-${run}-${name}`;
const orgs = [id('org'), id('other-org')];

let server: Server;
let base: string;
const sockets: Socket[] = [];

function token(role: StaffAuth['role'], extra: Partial<StaffAuth> = {}, seconds?: number) {
  return signAccessToken(
    {
      userId: id(role),
      organizationId: id('org'),
      role,
      allOutlets: false,
      outletId: id('hsr'),
      station: role === 'STATION' ? 'CURRY' : null,
      ...extra,
    },
    seconds
  );
}

async function call(method: string, path: string, options: { body?: unknown; staff?: string; guest?: string } = {}) {
  const res = await fetch(`${base}/api/v1${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(options.staff ? { authorization: `Bearer ${options.staff}` } : {}),
      ...(options.guest ? { 'x-order-token': options.guest } : {}),
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  return { status: res.status, body: (await res.json()) as any };
}

const orderBody = (lines: [string, number][], extra: object = {}) => ({
  outletId: id('hsr'),
  brandId: id('bo'),
  source: 'WEBSITE',
  lines: lines.map(([dish, quantity]) => ({ dishId: id(dish), quantity })),
  ...extra,
});
const place = (lines: [string, number][], extra: object = {}) =>
  call('POST', '/orders', { body: orderBody(lines, extra) });

const tickets = async (station: string, staff: string, query = '') =>
  (await call('GET', `/kitchen/tickets?station=${station}${query}`, { staff })).body.data as any[];

function connect(auth: () => object): Socket {
  const socket = io(base, { auth: (send) => send(auth()), reconnectionDelay: 50, forceNew: true });
  sockets.push(socket);
  return socket;
}
function once<T = any>(socket: Socket, event: string, ms = 5000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`No "${event}" within ${ms} ms`)), ms);
    socket.once(event, (value: T) => {
      clearTimeout(timer);
      resolve(value);
    });
  });
}

before(async () => {
  await prisma.organization.createMany({ data: orgs.map((org) => ({ id: org, name: org })) });
  await prisma.outlet.createMany({
    data: [
      { id: id('hsr'), organizationId: orgs[0], name: 'HSR' },
      { id: id('wf'), organizationId: orgs[0], name: 'Whitefield' },
      { id: id('other-outlet'), organizationId: orgs[1], name: 'Other' },
    ],
  });
  await prisma.brand.createMany({
    data: [
      { id: id('bo'), organizationId: orgs[0], name: 'Bowlful', code: 'BO' },
      { id: id('wr'), organizationId: orgs[0], name: 'WrapStreet', code: 'WR' },
      { id: id('other-brand'), organizationId: orgs[1], name: 'Other', code: 'BO' },
    ],
  });
  await prisma.station.createMany({
    data: [
      ...['CURRY', 'FRY'].map((s) => ({ id: id(s), organizationId: orgs[0], name: s, normalizedName: s })),
      { id: id('other-curry'), organizationId: orgs[1], name: 'CURRY', normalizedName: 'CURRY' },
    ],
  });
  await prisma.user.createMany({
    data: [
      { role: 'STATION' as const, outletId: id('hsr'), stationId: id('CURRY') },
      { role: 'HEAD_CHEF' as const, allOutlets: true },
    ].map((user) => ({
      ...user, id: id(user.role), organizationId: orgs[0], name: user.role,
      loginId: id(user.role).toLowerCase(), passwordHash: '!',
    })),
  });
  await prisma.packaging.createMany({
    data: [['bo', orgs[0]], ['wr', orgs[0]], ['other-brand', orgs[1]]].map(([brand, organizationId]) => ({
      id: id(`pack-${brand}`), organizationId, brandId: id(brand), code: 'BOX', name: 'Box',
    })),
  });
  const basePreps: [string, string, string][] = [
    ['dal', 'CURRY', orgs[0]],
    ['gravy', 'CURRY', orgs[0]],
    ['fries', 'FRY', orgs[0]],
    ['other-dal', 'other-curry', orgs[1]],
  ];
  await prisma.basePreparation.createMany({
    data: basePreps.map(([name, station, organizationId]) => ({
      id: id(name), organizationId, name, normalizedName: name, stationId: id(station), isVeg: name !== 'gravy',
    })),
  });

  // name, brand, price, prep minutes, bases, live, veg
  const dishes: [string, string, number, number, string[], boolean, boolean][] = [
    ['khichdi', 'bo', 16900, 12, ['dal'], true, true],
    ['combo', 'bo', 20000, 18, ['gravy', 'fries'], true, false],
    ['off-sale', 'bo', 10000, 12, ['dal'], false, true],
    ['wrap', 'wr', 19900, 12, ['gravy'], true, false],
    ['other-dish', 'other-brand', 5000, 10, ['other-dal'], true, true],
  ];
  for (const [name, brand, price, prepTime, bases, isLive, isVeg] of dishes) {
    const other = brand === 'other-brand';
    const organizationId = other ? orgs[1] : orgs[0];
    await prisma.menuItem.create({
      data: {
        id: id(name), organizationId, brandId: id(brand), sku: name, name, packagingId: id(`pack-${brand}`), priceOwnSite: price, prepTime, isLive, isVeg,
        dishBases: { create: bases.map((b) => ({ basePrepId: id(b) })) },
        outlets: {
          create: (other ? ['other-outlet'] : ['hsr', 'wf']).map((o) => ({ outletId: id(o) })),
        },
      },
    });
  }

  server = createServer(app);
  startRealtime(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  sockets.forEach((socket) => socket.disconnect());
  server?.closeAllConnections();
  await new Promise((resolve) => (server ? server.close(resolve) : resolve(null)));

  const where = { organizationId: { in: orgs } };
  const order = { order: where };
  await prisma.ticketPart.deleteMany({ where: { ticket: where } });
  await prisma.ticket.deleteMany({ where });
  await prisma.orderEvent.deleteMany({ where: order });
  await prisma.orderLine.deleteMany({ where: order });
  await prisma.order.deleteMany({ where });
  await prisma.menuItemOutlet.deleteMany({ where });
  await prisma.dishBase.deleteMany({ where });
  await prisma.outletBaseStatus.deleteMany({ where });
  await prisma.outletBrand.deleteMany({ where });
  await prisma.menuItem.deleteMany({ where });
  await prisma.packaging.deleteMany({ where });
  await prisma.user.deleteMany({ where });
  await prisma.basePreparation.deleteMany({ where });
  await prisma.station.deleteMany({ where });
  await prisma.brand.deleteMany({ where });
  await prisma.outlet.deleteMany({ where });
  await prisma.organization.deleteMany({ where: { id: { in: orgs } } });
  await prisma.$disconnect();
});

describe('placing an order', () => {
  it('saves the order with server prices, promised time and code', async () => {
    const { status, body } = await place([['khichdi', 2]], { total: 1, promisedAt: '2000-01-01' });
    assert.equal(status, 201);
    const order = body.data;
    assert.equal(order.total, 33800); // the total of 1 sent by the browser is ignored
    assert.deepEqual(
      order.lines.map(({ id: _id, ...line }: any) => line),
      [{ dishId: id('khichdi'), name: 'khichdi', isVeg: true, quantity: 2, unitPrice: 16900, lineTotal: 33800 }]
    );
    assert.equal(order.status, 'PLACED');
    assert.match(order.handoverCode, /^\d{4}$/);
    assert.equal(typeof order.orderNumber, 'number');
    assert.equal(Date.parse(order.promisedAt) - Date.parse(order.placedAt), 15 * 60_000);
  });

  it('refuses wrong data and unknown records', async () => {
    const bad = [
      await place([]),
      await place([['khichdi', 0]]),
      await place([['khichdi', 1.5]]),
      await place([['khichdi', 1], ['khichdi', 1]]),
      await place([['khichdi', 1]], { source: 'APP' }),
      await call('POST', '/orders'),
    ];
    for (const res of bad) {
      assert.equal(res.status, 400);
      assert.equal(res.body.error, 'VALIDATION_ERROR');
    }
    const broken = await fetch(`${base}/api/v1/orders`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{oops',
    });
    assert.equal(broken.status, 400);
    assert.equal(((await broken.json()) as any).error, 'VALIDATION_ERROR');

    for (const res of [
      await place([['khichdi', 1]], { outletId: 'nope' }),
      await place([['khichdi', 1]], { brandId: 'nope' }),
      await place([['nope', 1]]),
      // Records of another company look exactly like records that do not exist
      await place([['khichdi', 1]], { brandId: id('other-brand') }),
      await place([['other-dish', 1]]),
    ]) {
      assert.equal(res.status, 404);
      assert.equal(res.body.error, 'NOT_FOUND');
    }
  });

  it('refuses a dish of another brand, off sale, sold out or of a stopped brand', async () => {
    const mixed = await place([['khichdi', 1], ['wrap', 1]]);
    assert.equal(mixed.status, 422);
    assert.equal(mixed.body.error, 'MIXED_BRANDS');

    const expectUnavailable = async (dish: string) => {
      const res = await place([[dish, 1]]);
      assert.equal(res.status, 409);
      assert.equal(res.body.error, 'DISH_NOT_AVAILABLE');
      assert.deepEqual(res.body.details.dishIds, [id(dish)]);
    };
    await expectUnavailable('off-sale');

    const soldOut = { outletId_basePrepId: { outletId: id('hsr'), basePrepId: id('fries') } };
    await prisma.outletBaseStatus.create({
      data: { organizationId: orgs[0], outletId: id('hsr'), basePrepId: id('fries'), soldOut: true },
    });
    await expectUnavailable('combo');
    assert.equal((await place([['combo', 1]], { outletId: id('wf') })).status, 201); // Whitefield still sells it
    await prisma.outletBaseStatus.update({ where: soldOut, data: { soldOut: false } });
    assert.equal((await place([['combo', 1]])).status, 201);

    const stopped = await prisma.outletBrand.create({
      data: { organizationId: orgs[0], outletId: id('hsr'), brandId: id('bo'), stoppedForDate: getTodayIstDate() },
    });
    await expectUnavailable('khichdi');
    await prisma.outletBrand.update({ where: { id: stopped.id }, data: { stoppedForDate: null } });
  });

  it('gives 40 orders placed together different codes, and loses none', async () => {
    const results = await Promise.all(Array.from({ length: 40 }, () => place([['khichdi', 1]], { outletId: id('wf') })));
    assert.ok(results.every((r) => r.status === 201), JSON.stringify(results.find((r) => r.status !== 201)?.body));
    assert.equal(new Set(results.map((r) => r.body.data.handoverCode)).size, 40);
  });

  it('the database itself refuses a repeated open code', async () => {
    const order = (await place([['khichdi', 1]])).body.data;
    const row = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    const { id: _id, orderNumber: _n, ...copy } = row;
    await assert.rejects(prisma.order.create({ data: copy }), { code: 'P2002' });
  });

  it('keeps the old price when the menu price changes', async () => {
    const order = (await place([['khichdi', 1]])).body.data;
    await prisma.menuItem.update({ where: { id: id('khichdi') }, data: { priceOwnSite: 99900 } });
    const again = await call('GET', `/orders/${order.id}`, { guest: order.orderToken });
    await prisma.menuItem.update({ where: { id: id('khichdi') }, data: { priceOwnSite: 16900 } });
    assert.equal(again.body.data.total, 16900);
  });
});

describe('opening an order', () => {
  it('guests need their own token; staff never see the code', async () => {
    const mine = (await place([['khichdi', 1]])).body.data;
    const someoneElse = (await place([['khichdi', 1]])).body.data;

    const ok = await call('GET', `/orders/${mine.id}`, { guest: mine.orderToken });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.data.handoverCode, mine.handoverCode);
    assert.equal('orderToken' in ok.body.data, false);

    assert.equal((await call('GET', `/orders/${mine.id}`, { guest: someoneElse.orderToken })).status, 404);
    assert.equal((await call('GET', `/orders/${mine.id}`)).status, 401);
    assert.equal((await call('GET', `/orders/${mine.id}`, { staff: 'not-a-token' })).status, 401);

    const staff = await call('GET', `/orders/${mine.id}`, { staff: token('PACKER') });
    assert.equal(staff.status, 200);
    assert.equal('handoverCode' in staff.body.data, false);

    const otherKitchen = token('PACKER', { outletId: id('wf') });
    const otherCompany = token('ADMINISTRATOR', { organizationId: orgs[1], allOutlets: true, outletId: null });
    assert.equal((await call('GET', `/orders/${mine.id}`, { staff: otherKitchen })).status, 404);
    assert.equal((await call('GET', `/orders/${mine.id}`, { staff: otherCompany })).status, 404);
  });
});

describe('kitchen tickets', () => {
  const curry = () => token('STATION');
  const fry = () => token('STATION', { station: 'FRY' });

  it('sends each base to its own station, earliest promised time first', async () => {
    const slow = (await place([['combo', 3]])).body.data; // 18 minutes
    const fast = (await place([['khichdi', 2]])).body.data; // 12 minutes, placed later

    const curryTickets = await tickets('CURRY', curry());
    const times = curryTickets.map((t) => Date.parse(t.promisedAt));
    assert.deepEqual(times, [...times].sort((a, b) => a - b));
    const ids = curryTickets.map((t) => t.orderId);
    assert.ok(ids.indexOf(fast.id) < ids.indexOf(slow.id));

    const curryPart = curryTickets.find((t) => t.orderId === slow.id).parts;
    assert.deepEqual(curryPart.map((p: any) => [p.baseName, p.dishName, p.quantity]), [['gravy', 'combo', 3]]);

    const fryTickets = await tickets('FRY', fry());
    assert.ok(fryTickets.some((t) => t.orderId === slow.id));
    assert.ok(!fryTickets.some((t) => t.orderId === fast.id));
  });

  it('checks login, role, station, kitchen and company', async () => {
    const get = (staff?: string, query = 'station=CURRY') =>
      call('GET', `/kitchen/tickets?${query}`, { staff }).then((r) => r.status);
    const admin = token('ADMINISTRATOR', { allOutlets: true, outletId: null });

    assert.equal(await get(), 401);
    assert.equal(await get(token('STATION', {}, -10)), 401); // expired
    assert.equal(await get(token('PACKER')), 403);
    assert.equal(await get(curry(), 'station=FRY'), 403);
    assert.equal(await get(curry(), 'station=PIZZA'), 400);
    assert.equal(await get(curry(), `station=CURRY&outletId=${id('wf')}`), 404);
    assert.equal(await get(admin), 400); // must choose a kitchen
    assert.equal(await get(admin, `station=CURRY&outletId=${id('wf')}`), 200);
    assert.equal(await get(admin, `station=CURRY&outletId=${id('other-outlet')}`), 404);
  });

  it('order is ready to pack only after every station is ready, with full history', async () => {
    const order = (await place([['combo', 1]])).body.data;
    const curryId = (await tickets('CURRY', curry())).find((t) => t.orderId === order.id).id;
    const fryId = (await tickets('FRY', fry())).find((t) => t.orderId === order.id).id;
    const ready = (ticketId: string, staff: string) => call('POST', `/kitchen/tickets/${ticketId}/ready`, { staff });

    assert.equal((await ready(fryId, curry())).status, 403);
    assert.equal((await ready(curryId, token('PACKER'))).status, 403);
    assert.equal((await ready(curryId, token('STATION', { outletId: id('wf') }))).status, 404);
    assert.equal((await ready(curryId, token('HEAD_CHEF', { organizationId: orgs[1], allOutlets: true }))).status, 404);

    const first = await ready(curryId, curry());
    assert.equal(first.body.data.status, 'READY');
    assert.equal(first.body.data.orderStatus, 'PLACED');
    assert.ok(!(await tickets('CURRY', curry())).some((t) => t.id === curryId));

    const last = await ready(fryId, fry());
    assert.equal(last.body.data.orderStatus, 'READY_TO_PACK');
    assert.deepEqual((await ready(fryId, fry())).body, last.body); // the same request twice

    const events = await prisma.orderEvent.findMany({ where: { orderId: order.id }, orderBy: { at: 'asc' } });
    assert.deepEqual(events.map((e) => [e.from, e.to]), [
      [null, 'PLACED'],
      ['PLACED', 'ACCEPTED'],
      ['ACCEPTED', 'PREPARING'],
      ['PREPARING', 'READY_TO_PACK'],
    ]);
  });

  it('two stations finishing at the same moment still complete the order', async () => {
    for (let i = 0; i < 10; i++) {
      const order = (await place([['combo', 1]])).body.data;
      const rows = await prisma.ticket.findMany({ where: { orderId: order.id } });
      const chef = token('HEAD_CHEF', { allOutlets: true, outletId: null });
      await Promise.all(rows.map((t) => call('POST', `/kitchen/tickets/${t.id}/ready`, { staff: chef })));
      const saved = await prisma.order.findUniqueOrThrow({ where: { id: order.id }, include: { events: true } });
      assert.equal(saved.status, 'READY_TO_PACK');
      assert.equal(saved.events.length, 4);
    }
  });
});

describe('live screens', () => {
  it('shows a new ticket within 2 seconds, only on the right screen', async () => {
    const curryScreen = connect(() => ({ token: token('STATION') }));
    const others = [
      connect(() => ({ token: token('STATION', { station: 'FRY' }) })),
      connect(() => ({ token: token('STATION', { outletId: id('wf') }) })),
      connect(() => ({
        token: token('STATION', { organizationId: orgs[1], outletId: id('other-outlet') }),
      })),
    ];
    await Promise.all([curryScreen, ...others].map((s) => once(s, 'connect')));
    const wrong: unknown[] = [];
    others.forEach((s) => s.onAny((...args) => wrong.push(args)));

    const created = once(curryScreen, 'ticket.created', 2000);
    const order = (await place([['khichdi', 1]])).body.data;
    const live = await created;
    const fromApi = (await tickets('CURRY', token('STATION'))).find((t) => t.orderId === order.id);
    assert.deepEqual(live, fromApi); // the same shape as the API

    const removed = once(curryScreen, 'ticket.ready', 2000);
    await call('POST', `/kitchen/tickets/${live.id}/ready`, { staff: token('STATION') });
    assert.deepEqual(await removed, { id: live.id });

    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.deepEqual(wrong, []);
  });

  it('refuses a screen without a valid login or for another station', async () => {
    const reason = async (auth: object) => (await once<Error>(connect(() => auth), 'connect_error')).message;
    assert.equal(await reason({}), 'UNAUTHORIZED');
    assert.equal(await reason({ token: token('PACKER') }), 'FORBIDDEN');
    assert.equal(await reason({ token: token('STATION'), station: 'FRY' }), 'FORBIDDEN');
    assert.equal(await reason({ token: token('STATION'), outletId: id('wf') }), 'NOT_FOUND');
  });

  it('drops the screen when its login expires, and it reconnects with a fresh one', async () => {
    let next = token('STATION', {}, 2);
    const screen = connect(() => ({ token: next }));
    await once(screen, 'connect');
    next = token('STATION');
    await once(screen, 'disconnect');
    await once(screen, 'connect');

    const created = once(screen, 'ticket.created', 2000);
    await place([['khichdi', 1]]);
    await created;
  });
});
