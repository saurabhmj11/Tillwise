import type { Book, Entry } from './ledger.ts'
export const units = ['pc', 'pack', 'kg', 'L'] as const
type Unit = (typeof units)[number]
export type Product = {
  id: string
  name: string
  unit: Unit
  price: number
  opening: number
  low: number
}
export type Line = Pick<Product, 'id' | 'name' | 'unit' | 'price'> & {
  qty: number
}
const validQty = (q: number, u: Unit) =>
  Number.isSafeInteger(q) &&
  q >= 0 &&
  q <= 999999999 &&
  (u === 'kg' || u === 'L' || q % 1000 === 0)
export function quantity(s: string, u: Unit) {
  if (!/^\d{1,6}(\.\d{1,3})?$/.test(s.trim()))
    throw Error('Use up to six digits and three decimal places.')
  const [a, b = ''] = s.trim().split('.')
  const q = Number(a) * 1000 + Number(b.padEnd(3, '0'))
  if (!validQty(q, u)) throw Error('Use whole numbers for pieces and packs.')
  return q
}
export function lineTotal(l: Line) {
  if (
    !validQty(l.qty, l.unit) ||
    !l.qty ||
    !Number.isSafeInteger(l.price) ||
    l.price <= 0 ||
    l.price > 9999999999
  )
    throw Error('Enter a positive quantity and price.')
  const total = Number((BigInt(l.qty) * BigInt(l.price) + 500n) / 1000n)
  if (total < 1 || total > 9999999999)
    throw Error('Line amount must be ₹0.01 to ₹99,999,999.99.')
  return total
}
export function balance(book: Book) {
  const products = book.products === undefined ? [] : book.products
  if (!Array.isArray(products)) throw Error('Unreadable catalogue.')
  const map = new Map<string, Product & { left: number }>()
  for (const p of products) {
    if (
      typeof p.id !== 'string' ||
      !p.id ||
      map.has(p.id) ||
      typeof p.name !== 'string' ||
      !p.name.trim() ||
      !units.includes(p.unit) ||
      !validQty(p.opening, p.unit) ||
      !validQty(p.low, p.unit) ||
      !Number.isSafeInteger(p.price) ||
      p.price <= 0 ||
      p.price > 9999999999
    )
      throw Error('Check product details and selling price.')
    map.set(p.id, { ...p, left: p.opening })
  }
  function apply(e: Entry, live: boolean) {
    if (e.lines === undefined) return
    if (!Array.isArray(e.lines) || !e.lines.length || e.kind === 'Collection')
      throw Error('Invalid basket.')
    let total = 0
    const seen = new Set<string>()
    for (const l of e.lines) {
      const p = map.get(l.id)
      if (
        !p ||
        p.unit !== l.unit ||
        typeof l.name !== 'string' ||
        !l.name.trim() ||
        seen.has(l.id)
      )
        throw Error('Check basket products.')
      seen.add(l.id)
      total += lineTotal(l)
      if (live) p.left += e.kind === 'Expense' ? l.qty : -l.qty
    }
    if (total !== e.amount || total > 9999999999)
      throw Error('Check basket total.')
  }
  for (const day of Object.values(book.days))
    for (const e of day.entries) apply(e, true)
  for (const report of book.reports)
    for (const e of report.day.entries) apply(e, false)
  if (book.adjustments !== undefined) {
    if (!Array.isArray(book.adjustments)) throw Error('Unreadable adjustments.')
    for (const a of book.adjustments) {
      const p = map.get(a.id)
      if (
        !p ||
        !validQty(Math.abs(a.delta), p.unit) ||
        !Number.isSafeInteger(a.delta) ||
        !a.delta ||
        typeof a.reason !== 'string' ||
        !a.reason.trim() ||
        typeof a.at !== 'string' ||
        !Number.isFinite(Date.parse(a.at))
      )
        throw Error('Check adjustment quantity and reason.')
      p.left += a.delta
    }
  }
  for (const p of map.values())
    if (p.left < 0 || !Number.isSafeInteger(p.left))
      throw Error(
        'Insufficient stock for ' +
          p.name +
          '. Check sales before removing a purchase.',
      )
  return [...map.values()]
}
export function validStock(book: Book) {
  try {
    balance(book)
    return true
  } catch {
    return false
  }
}
