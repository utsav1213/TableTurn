import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addDish, removeDish, setQuantity, getOrderSelection } from '../src/features/ordering/cart.ts'

test('adding a dish twice consolidates quantities without mutating input', () => {
  const original = addDish([], 'dish-a')
  const next = addDish(original, 'dish-a')
  assert.deepEqual(original, [{ dishId: 'dish-a', quantity: 1 }])
  assert.deepEqual(next, [{ dishId: 'dish-a', quantity: 2 }])
})

test('different dishes remain distinct', () => {
  assert.deepEqual(addDish(addDish([], 'dish-a'), 'dish-b'), [
    { dishId: 'dish-a', quantity: 1 }, { dishId: 'dish-b', quantity: 1 },
  ])
})

test('decrement and zero remove a line; removing absent dish is safe', () => {
  const cart = setQuantity([], 'dish-a', 2)
  assert.deepEqual(removeDish(cart, 'dish-a'), [{ dishId: 'dish-a', quantity: 1 }])
  assert.deepEqual(removeDish(removeDish(cart, 'dish-a'), 'dish-a'), [])
  assert.deepEqual(removeDish(cart, 'missing'), cart)
})

test('rejects blank IDs and invalid quantities', () => {
  assert.throws(() => addDish([], ' '))
  for (const quantity of [-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => setQuantity([], 'dish-a', quantity))
  }
  assert.throws(() => addDish(setQuantity([], 'dish-a', Number.MAX_SAFE_INTEGER), 'dish-a'))
})

test('selection snapshot omits client price and total fields', () => {
  const result = getOrderSelection([{ dishId: 'dish-a', quantity: 2, price: 1, total: 2 }])
  assert.deepEqual(result, [{ dishId: 'dish-a', quantity: 2 }])
})
