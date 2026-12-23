/** Client-side selection state for the first website-order flow.
 * Not an API contract: the server owns pricing, validation, and order creation.
 */
export type CartLine = Readonly<{ dishId: string; quantity: number }>
export type Cart = readonly CartLine[]

export function setQuantity(cart: Cart, dishId: string, quantity: number): Cart {
  if (!dishId.trim()) throw new Error('Dish ID is required')
  if (!Number.isSafeInteger(quantity) || quantity < 0) {
    throw new Error('Quantity must be a non-negative safe integer')
  }
  if (quantity === 0) return cart.filter((line) => line.dishId !== dishId)
  if (cart.some((line) => line.dishId === dishId)) {
    return cart.map((line) => line.dishId === dishId ? { dishId, quantity } : line)
  }
  return [...cart, { dishId, quantity }]
}

export function addDish(cart: Cart, dishId: string): Cart {
  const current = cart.find((line) => line.dishId === dishId)?.quantity ?? 0
  return setQuantity(cart, dishId, current + 1)
}

export function removeDish(cart: Cart, dishId: string): Cart {
  const current = cart.find((line) => line.dishId === dishId)?.quantity ?? 0
  return setQuantity(cart, dishId, Math.max(0, current - 1))
}

/** Local selection snapshot, intentionally excluding prices and totals.
 * Adapt to the agreed server API once its contract is available.
 */
export function getOrderSelection(cart: Cart): CartLine[] {
  return cart.map(({ dishId, quantity }) => ({ dishId, quantity }))
}
