import type { Cart } from './cart.ts'
import type { MenuItem } from './menu.ts'

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
export const formatPrice = (paise: number) => rupees.format(paise / 100)
export const formatTime = (iso: string) => new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short',
}).format(new Date(iso))

export function orderBody(outletId: string, menu: MenuItem[], cart: Cart) {
  if (!outletId.trim() || outletId.length > 100 || !cart.length || cart.length > 50) {
    throw new Error('Choose between 1 and 50 dishes from one kitchen.')
  }
  const seen = new Set<string>()
  const brandId = menu.find(item => item.id === cart[0].dishId)?.brand.id
  if (!brandId || brandId.length > 100) throw new Error('Reload the menu and check your dishes.')
  const lines = cart.map(({ dishId, quantity }) => {
    const dish = menu.find(item => item.id === dishId)
    if (!dish || dish.brand.id !== brandId || dish.brand.id === 'demo' ||
        !dishId.trim() || dishId.length > 100 || seen.has(dishId) ||
        !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      throw new Error('Check your dishes and quantities before ordering.')
    }
    seen.add(dishId)
    return { dishId, quantity }
  })
  return { outletId, brandId, source: 'WEBSITE' as const, lines }
}

export type Receipt = {
  id: string
  orderNumber: number
  orderToken: string
  handoverCode: string
  promisedAt: string
  status: string
  total: number
}

export class OrderError extends Error {
  code: string
  constructor(code: string, message: string) {
    super(message)
    this.code = code
  }
}

const statuses = ['PLACED', 'ACCEPTED', 'PREPARING', 'READY_TO_PACK', 'PACKED', 'HANDED_OVER', 'CANCELLED']
async function readOrder(response: Response, previous?: Receipt): Promise<Receipt> {
  const result = await response.json().catch(() => null)
  if (!response.ok) {
    const code = typeof result?.error === 'string' ? result.error : 'REQUEST_FAILED'
    if (response.status >= 500) throw new Error('Server error')
    const messages: Record<string, string> = {
      VALIDATION_ERROR: 'Check your order details.',
      MIXED_BRANDS: 'Choose dishes from one brand only.',
      DISH_NOT_AVAILABLE: 'Some dishes are no longer available. Please review the updated menu.',
      NOT_FOUND: previous ? 'This order could not be found.' : 'Please check the kitchen and menu.',
      TOO_MANY_ATTEMPTS: 'Please wait a moment before trying again.',
    }
    throw new OrderError(code, messages[code] ?? 'Request declined. Check your details.')
  }
  const data = result?.data
  const token = previous?.orderToken ?? data?.orderToken
  if (response.status !== (previous ? 200 : 201) || result?.success !== true ||
      typeof data?.id !== 'string' || !data.id.trim() || (previous && data.id !== previous.id) ||
      typeof token !== 'string' || !token.trim() || !statuses.includes(data.status) ||
      !Number.isSafeInteger(data.orderNumber) || !Number.isSafeInteger(data.total) || data.total < 0 ||
      typeof data.promisedAt !== 'string' || !Number.isFinite(Date.parse(data.promisedAt)) ||
      typeof data.handoverCode !== 'string' || !data.handoverCode.trim()) {
    throw new Error('Invalid order response')
  }
  return { id: data.id, orderNumber: data.orderNumber, total: data.total, status: data.status,
    promisedAt: data.promisedAt, orderToken: token, handoverCode: data.handoverCode }
}

export async function placeOrder(base: string, outlet: string, menu: MenuItem[], cart: Cart) {
  const body = orderBody(outlet, menu, cart)
  return readOrder(await fetch(base.replace(/\/+$/, '') + '/orders', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(15000),
  }))
}

export async function refreshOrder(base: string, previous: Receipt) {
  const url = base.replace(/\/+$/, '') + '/orders/' + encodeURIComponent(previous.id)
  return readOrder(await fetch(url, {
    headers: { 'X-Order-Token': previous.orderToken }, cache: 'no-store',
    redirect: 'error', signal: AbortSignal.timeout(10000),
  }), previous)
}
