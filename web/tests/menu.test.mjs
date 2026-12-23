import test from 'node:test'
import assert from 'node:assert/strict'
import { parseOutletMenu, outletMenuUrl, demoMenu } from '../src/features/ordering/menu.ts'
const other = { ...demoMenu[0], id: 'other', brand: { id: 'other', name: 'Other', code: 'XX' } }
test('filters outlet menu by pilot brand', () => assert.deepEqual(parseOutletMenu({success:true,data:[...demoMenu,other]}, 'BO'), demoMenu))
test('rejects unsuccessful or malformed responses', () => {
  for (const value of [null, {success:false,data:[]}, {success:true,data:[{}]}, {success:true,data:[{...demoMenu[0],price:-1}]}]) assert.throws(() => parseOutletMenu(value,'BO'))
})
test('rejects duplicate item IDs', () => assert.throws(() => parseOutletMenu({success:true,data:[demoMenu[0],demoMenu[0]]},'BO')))
test('accepts an empty menu', () => assert.deepEqual(parseOutletMenu({success:true,data:[]},'BO'),[]))
test('encodes outlet ID and normalizes URL', () => assert.equal(outletMenuUrl('/api/v1/', 'hsr / a'), '/api/v1/outlets/hsr%20%2F%20a/menu?brand=BO'))

import { formatPrice, formatTime, orderBody, placeOrder, refreshOrder } from '../src/features/ordering/orders.ts'

const menu = [{ ...demoMenu[0], id: 'dish-111', brand: { id: 'brand-bo', name: 'Bowlful', code: 'BO' }, price: 16900 }]
const cart = [{ dishId: 'dish-111', quantity: 2 }]
const order = { id: 'order/1', orderNumber: 101, handoverCode: '0427', total: 33800,
  promisedAt: '2026-12-23T14:45:00.000Z', status: 'PLACED' }
const receipt = { ...order, orderToken: 'test-only' }

test('formats whole paise and India time', () => {
  assert.equal(formatPrice(16900), '₹169.00')
  assert.match(formatTime(order.promisedAt), /8:15\s*pm/i)
  assert.throws(() => parseOutletMenu({ success: true, data: [{ ...menu[0], price: 1.5 }] }, 'BO'))
})
test('encodes the brand filter', () => {
  assert.equal(outletMenuUrl('/api/v1/', 'a', 'A&B'), '/api/v1/outlets/a/menu?brand=A%26B')
})
test('website orders contain only server menu IDs and quantities', () => {
  assert.deepEqual(orderBody('hsr', menu, [{ ...cart[0], price: 1, total: 2 }]), {
    outletId: 'hsr', brandId: 'brand-bo', source: 'WEBSITE', lines: cart,
  })
})
test('rejects bad line counts, unknown or duplicate dishes and bad quantities', () => {
  for (const lines of [[], [...cart,...cart], Array(51).fill(cart[0]), [{dishId:'other',quantity:1}],
    ...[0, -1, 1.5, 101].map(quantity => [{ ...cart[0], quantity }])]) {
    assert.throws(() => orderBody('hsr', menu, lines))
  }
  assert.equal(orderBody('hsr',menu,[{...cart[0],quantity:100}]).lines[0].quantity,100)
})
test('rejects demo and mixed brands', () => {
  assert.throws(() => orderBody('hsr', demoMenu, [{ dishId: demoMenu[0].id, quantity: 1 }]))
  assert.throws(() => orderBody('hsr', [...menu,other], [...cart, {dishId:other.id, quantity:1}]))
})
test('posts once, trusts the returned total and preserves the leading zero', async t => {
  const request = t.mock.method(globalThis, 'fetch', async () => Response.json({
    success: true, data: {...receipt, total: 35000},
  }, { status: 201 }))
  const result = await placeOrder('/api/v1/', 'hsr', menu, cart)
  assert.equal(request.mock.callCount(), 1)
  const [url, init] = request.mock.calls[0].arguments
  assert.equal(url, '/api/v1/orders')
  assert.equal(init.method, 'POST')
  assert.deepEqual(JSON.parse(init.body), orderBody('hsr', menu, cart))
  assert.equal(result.total, 35000)
  assert.equal(result.handoverCode, '0427')
})
test('refresh sends guest token only in the header and retains it in memory', async t => {
  const request = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ success: true, data: {...order, status: 'READY_TO_PACK'} }))
  const result = await refreshOrder('/api/v1', receipt)
  const [url, init] = request.mock.calls[0].arguments
  assert.equal(url, '/api/v1/orders/order%2F1')
  assert.deepEqual(init.headers, { 'X-Order-Token': 'test-only' })
  assert.equal(result.orderToken, 'test-only')
  assert.equal(result.status, 'READY_TO_PACK')
})
test('rejects a missing receipt token and wrong order on refresh', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({success:true,data:order}, {status:201}))
  await assert.rejects(placeOrder('/api/v1', 'hsr', menu, cart))
  globalThis.fetch.mock.mockImplementation(async () => Response.json({success:true,data:{...order,id:'wrong'}}))
  await assert.rejects(refreshOrder('/api/v1', receipt))
})
test('returns an actionable error for an unavailable dish', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({error:'DISH_NOT_AVAILABLE'}, {status:409}))
  await assert.rejects(placeOrder('/api/v1', 'hsr', menu, cart), {code:'DISH_NOT_AVAILABLE'})
})
