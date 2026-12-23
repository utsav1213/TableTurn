export type MenuItem = {
  id: string; name: string; sku: string; brand: { id: string; name: string; code: string }
  price: number; isVeg: boolean
}
type JsonObject = Record<string, unknown>
function object(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
export function parseOutletMenu(value: unknown, brandCode: string): MenuItem[] {
  if (!object(value) || value.success !== true || !Array.isArray(value.data)) {
    throw new Error('Unexpected menu response')
  }
  const ids = new Set<string>()
  const items: MenuItem[] = []
  for (const row of value.data) {
    if (!object(row) || !object(row.brand) ||
      typeof row.id !== 'string' || !row.id.trim() || typeof row.name !== 'string' ||
      typeof row.sku !== 'string' || typeof row.brand.id !== 'string' || !row.brand.id.trim() ||
      typeof row.brand.name !== 'string' || typeof row.brand.code !== 'string' ||
      typeof row.price !== 'number' || !Number.isSafeInteger(row.price) || row.price < 0 ||
      typeof row.isVeg !== 'boolean') throw new Error('Invalid menu item')
    if (row.brand.code !== brandCode) continue
    if (ids.has(row.id)) throw new Error('Duplicate menu item')
    ids.add(row.id)
    items.push({ id: row.id, name: row.name, sku: row.sku, price: row.price,
      brand: { id: row.brand.id, name: row.brand.name, code: row.brand.code }, isVeg: row.isVeg })
  }
  return items
}
export function outletMenuUrl(base: string, outletId: string, brand = 'BO'): string {
  return base.replace(/\/+$/, '') + '/outlets/' + encodeURIComponent(outletId) + '/menu?brand=' + encodeURIComponent(brand)
}
export const demoMenu: MenuItem[] = [
  { id: 'demo-1', name: 'Sample vegetable bowl', sku: 'DEMO-1', brand: { id: 'demo', name: 'Bowlful', code: 'BO' }, price: 19900, isVeg: true },
  { id: 'demo-2', name: 'Sample curry bowl', sku: 'DEMO-2', brand: { id: 'demo', name: 'Bowlful', code: 'BO' }, price: 24900, isVeg: false },
]
