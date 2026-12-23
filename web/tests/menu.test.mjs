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
test('encodes outlet ID and normalizes URL', () => assert.equal(outletMenuUrl('/api/v1/', 'hsr / a'), '/api/v1/menu/outlets/hsr%20%2F%20a/menu'))
