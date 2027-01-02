import { amounts, validPayment } from './payments.ts'
import type { Book, Entry } from './ledger.ts'
export const units = ['pc', 'pack', 'kg', 'L'] as const
type Unit = (typeof units)[number]
export type Product = {
  quickQty?: number
  alias?: string
  countedOn?: string
  expiry?: string
  since?: string
  openingRates?: Record<string, number>
  unitCost?: number
  barcode?: string
  id: string
  name: string
  unit: Unit
  price: number
  opening: number
  low: number
}
export type Line = Pick<Product, 'id' | 'name' | 'unit' | 'price'> & {
  unitCost?: number
  qty: number
}
const validCost = (v?: number) =>
  v === undefined || (Number.isSafeInteger(v) && v > 0 && v <= 9999999999)
export function trading(book: Book, month: string) {
  let sales = 0,
    covered = 0,
    gross = 0,
    purchases = 0
  const orders: { date: string; supplier: string; entry: Entry }[] = []
  for (const date of Object.keys(book.days).sort().reverse()) {
    if (date.slice(0, 7) !== month) continue
    for (const entry of book.days[date].entries) {
      if (
        entry.kind === 'Expense' &&
        entry.lines &&
        !entry.returnOf &&
        !entry.deferred
      ) {
        purchases += entry.amount
        orders.push({ date, supplier: entry.supplier || 'Unlabelled', entry })
      }
      if (
        entry.kind !== 'Sale' &&
        entry.kind !== 'Credit sale' &&
        !entry.returnOf
      )
        continue
      const sign = entry.returnOf ? -1 : 1
      sales += sign * entry.amount
      for (const line of entry.lines ?? []) {
        if (line.unitCost === undefined) continue
        const revenue = lineTotal(line)
        covered += sign * revenue
        gross +=
          sign * revenue -
          (entry.returnOf && !entry.resell ? 0 : sign) *
            Number((BigInt(line.qty) * BigInt(line.unitCost) + 500n) / 1000n)
      }
    }
  }
  return { sales, covered, gross, purchases, orders }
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
export function barcodeKey(raw: string) {
  if (
    typeof raw !== 'string' ||
    !/^(?:\d{8}|\d{12,14})$/.test(raw) ||
    /^0+$/.test(raw)
  )
    throw Error('Use an 8, 12, 13 or 14 digit product barcode.')
  const padded = raw.padStart(14, '0')
  const checksum = Array.from(padded).reduce(
    (sum, digit, index) => sum + Number(digit) * (index % 2 ? 1 : 3),
    0,
  )
  if (checksum % 10)
    throw Error('Check the barcode digits or leave the field empty.')
  return padded
}
const monthKey = (v: unknown) =>
  typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)
export function balance(book: Book) {
  const products = book.products === undefined ? [] : book.products
  if (!Array.isArray(products)) throw Error('Unreadable catalogue.')
  const map = new Map<string, Product & { left: number }>()
  const codes = new Set<string>()
  const names = new Set(
    products.map((p) =>
      p.name.normalize().trim().toLowerCase().replace(/\s+/g, ' '),
    ),
  )
  for (const p of products) {
    if (p.quickQty !== undefined) lineTotal({ ...p, qty: p.quickQty })
    if (p.alias !== undefined) {
      if (typeof p.alias !== 'string' || !p.alias.trim() || p.alias.length > 40)
        throw Error('Check shortcut name.')
      const alias = p.alias
        .normalize()
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ')
      if (names.has(alias)) throw Error('Use a unique shortcut name.')
      names.add(alias)
    }
    if (
      p.countedOn !== undefined &&
      (typeof p.countedOn !== 'string' ||
        !/^\d{4}-\d\d-\d\d$/.test(p.countedOn))
    )
      throw Error('Check count date.')
    if (p.barcode !== undefined) {
      const code = barcodeKey(p.barcode)
      if (codes.has(code))
        throw Error('This barcode already belongs to another product.')
      codes.add(code)
    }
    if (
      (p.expiry !== undefined &&
        (typeof p.expiry !== 'string' ||
          !/^\d{4}-\d{2}-\d{2}$/.test(p.expiry))) ||
      (p.since !== undefined && !monthKey(p.since)) ||
      (p.openingRates !== undefined &&
        (!p.openingRates ||
          typeof p.openingRates !== 'object' ||
          Array.isArray(p.openingRates) ||
          Object.entries(p.openingRates).some(
            ([m, rate]) => !monthKey(m) || !validCost(rate),
          ))) ||
      typeof p.id !== 'string' ||
      !p.id ||
      map.has(p.id) ||
      typeof p.name !== 'string' ||
      !p.name.trim() ||
      !units.includes(p.unit) ||
      !validCost(p.unitCost) ||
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
    if (
      e.supplier !== undefined &&
      (typeof e.supplier !== 'string' ||
        !e.supplier.trim() ||
        e.supplier.length > 40 ||
        e.kind !== 'Expense' ||
        !e.lines)
    )
      throw Error('Check supplier.')
    if (e.lines === undefined) return
    if (!Array.isArray(e.lines) || !e.lines.length || e.kind === 'Collection')
      throw Error('Invalid basket.')
    let total = 0
    const seen = new Set<string>()
    for (const l of e.lines) {
      const p = map.get(l.id)
      if (
        !p ||
        !validCost(l.unitCost) ||
        p.unit !== l.unit ||
        typeof l.name !== 'string' ||
        !l.name.trim() ||
        seen.has(l.id)
      )
        throw Error('Check basket products.')
      seen.add(l.id)
      total += lineTotal(l)
      if (live && (!e.returnOf || e.resell))
        p.left += e.kind === 'Expense' ? l.qty : -l.qty
    }
    if (total !== e.amount || total > 9999999999)
      throw Error('Check basket total.')
  }
  verifyLinks(book)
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
        (a.openingMonth !== undefined && !monthKey(a.openingMonth)) ||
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

// Validate across dates on restore, editing and deleting, not just at checkout.
function verifyLinks(book: Book) {
  const invoices = new Set<string>(),
    returned = new Map<
      string,
      { qty: Map<string, number>; cash: number; upi: number }
    >()
  const creditLeft = new Map<string, number>()
  const sales = new Map<string, Entry>(),
    outstanding = new Map<string, number>()
  for (const date of Object.keys(book.days).sort()) {
    const rows = book.days[date].entries
    for (const e of rows) {
      if (!validPayment(e)) throw Error('Check payment or due date.')
      if (
        (e.kind === 'Sale' && e.lines) ||
        (e.kind === 'Credit sale' && (e.lines || e.account))
      ) {
        if (sales.has(e.id)) throw Error('Duplicate item sale.')
        sales.set(e.id, e)
        if (e.account && !e.lines) creditLeft.set(e.id, e.amount)
      }
      if (e.invoiceNo !== undefined) {
        if (
          typeof e.invoiceNo !== 'string' ||
          !e.invoiceNo.trim() ||
          !e.supplier ||
          !e.lines
        )
          throw Error('Check supplier invoice.')
        const key = JSON.stringify([
          e.supplier.trim().toLowerCase(),
          e.invoiceNo.trim().toLowerCase(),
        ])
        if (invoices.has(key))
          throw Error('This supplier invoice is already recorded.')
        invoices.add(key)
      }
      if (e.deferred !== undefined) {
        if (
          e.deferred !== true ||
          !e.invoiceNo ||
          !e.lines ||
          e.kind !== 'Expense' ||
          outstanding.has(e.id)
        )
          throw Error('Check supplier credit.')
        outstanding.set(e.id, e.amount)
      }
    }
    for (const e of rows) {
      if (e.pays !== undefined) {
        const remaining = outstanding.get(e.pays)
        if (
          e.kind !== 'Expense' ||
          e.returnOf ||
          e.lines ||
          remaining === undefined ||
          remaining < e.amount
        )
          throw Error('Check supplier balance.')
        outstanding.set(e.pays, remaining - e.amount)
      }
      if (e.returnOf !== undefined || e.resell !== undefined) {
        const sale = sales.get(e.returnOf ?? '')
        if (sale?.account && !sale.lines && sale.kind === 'Credit sale') {
          const left = creditLeft.get(sale.id) ?? 0
          if (
            e.lines ||
            e.kind !== 'Expense' ||
            e.resell !== false ||
            e.channel !== 'cash' ||
            e.account !== sale.account ||
            e.amount > left ||
            e.deferred ||
            e.invoiceNo ||
            e.pays ||
            e.supplier
          )
            throw Error('Check original sale and previous returns.')
          creditLeft.set(sale.id, left - e.amount)
          continue
        }
        if (
          !sale ||
          !sale.lines ||
          e.kind !== 'Expense' ||
          e.deferred ||
          e.invoiceNo ||
          e.account !== sale.account ||
          (sale.kind === 'Credit sale' && !sale.account) ||
          !e.lines?.length ||
          e.supplier ||
          e.pays ||
          typeof e.resell !== 'boolean'
        )
          throw Error('Check original sale and previous returns.')
        const used = returned.get(sale.id) ?? {
          qty: new Map<string, number>(),
          cash: 0,
          upi: 0,
        }
        const delta = amounts(e),
          limit = amounts(sale)
        used.cash -= delta.cash
        used.upi -= delta.upi
        if (used.cash > limit.cash || used.upi > limit.upi)
          throw Error('Check refund amount.')
        for (const line of e.lines) {
          const original = sale.lines.find((l) => l.id === line.id)
          const prev = used.qty.get(line.id) ?? 0
          const next = prev + line.qty
          if (
            !original ||
            original.price !== line.price ||
            original.unitCost !== line.unitCost ||
            next > original.qty
          )
            throw Error('Check original sale and previous returns.')
          // Do not round a fractional line twice. Ask for one combined return if it would create or lose a paisa.
          if (
            lineTotal(line) + (prev ? lineTotal({ ...line, qty: prev }) : 0) !==
            lineTotal({ ...line, qty: next })
          )
            throw Error('Return these units together to avoid rounding.')
          if (
            next < original.qty &&
            lineTotal({ ...line, qty: next }) +
              lineTotal({ ...line, qty: original.qty - next }) !==
              lineTotal(original)
          )
            throw Error('Return these units together to avoid rounding.')
          used.qty.set(line.id, next)
        }
        returned.set(sale.id, used)
      }
    }
  }
}
