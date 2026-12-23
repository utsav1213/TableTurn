export type SampleItem = {
  id: string
  sku: string
  name: string
  brand: { name: string; code: string; color: string | null }
  stations: string[]
  isVeg: boolean
  isLive: boolean
  outletPrices: { outletId: string; outletName: string; price: number; isOwnPrice: boolean; isAvailable: boolean }[]
  teamDefaults: { timeSlot: string; choices: string; portion: string }
  fileRowNumber: number
  checks: { column: string; file: string; saved: string; matches: boolean }[]
  questions: string[]
}

export async function fetchSampleItems(token: string): Promise<SampleItem[]> {
  let response: Response
  try {
    response = await fetch('/api/v1/menu/samples', { headers: { Authorization: `Bearer ${token}` } })
  } catch {
    throw new Error('Cannot reach the server.')
  }
  if (response.status === 401) throw new Error('The token is wrong or has expired. Make a new one.')
  if (response.status === 403) throw new Error('This login is not allowed to see the menu. Use an admin token.')
  if (!response.ok) throw new Error(`The API did not answer correctly (${response.status}). Is the backend running?`)
  return ((await response.json()) as { data: SampleItem[] }).data
}
