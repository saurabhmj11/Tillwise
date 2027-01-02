import {
  balance,
  lineTotal,
  quantity,
  units,
  type Product,
} from './inventory.ts'
import { dateKey, paise, type Book } from './ledger.ts'

export const header = 'product,unit,opening,rate'
export const sample = header + '\r\nRice,kg,25.5,65.50\r\nSoap,pc,30,35\r\n'
const key = (name: string) =>
  name.normalize().trim().replace(/\s+/g, ' ').toLowerCase()
const unsafe = /^[=+@-]|[\x00-\x1f\uFFFD]/
function fields(row: string) {
  const match =
    /^(?:"((?:[^"]|"")*)"|([^",]*)),([^",]*),([^",]*),([^",]*)$/.exec(row)
  if (!match) throw Error('Use four columns and ungrouped numbers.')
  return [
    (match[1] ?? match[2]).replaceAll('""', '"').trim(),
    ...match.slice(3).map((s) => s.trim()),
  ]
}

// A preview is a new book. The saved book changes only after explicit acceptance.
export function opening(book: Book, text: string, date: string) {
  const month = date.slice(0, 7)
  const rows = text.trim().split(/\r?\n/)
  if (rows.shift() !== header || !rows.length || rows.length > 2000)
    throw Error('Use the stock template with 1 to 2,000 products.')
  if (book.days[date]?.locked) throw Error('This day is closed.')
  const lookup = new Map<string, Product>()
  const products = [...(book.products ?? [])]
  for (const p of products) {
    if (lookup.has(key(p.name))) throw Error('Use a unique product name.')
    lookup.set(key(p.name), p)
  }
  const current = new Map(balance(book).map((p) => [p.id, p.left]))
  const moved = new Set<string>()
  for (const [day, d] of Object.entries(book.days))
    if (day.slice(0, 7) >= month)
      for (const e of d.entries) for (const l of e.lines ?? []) moved.add(l.id)
  for (const a of book.adjustments ?? [])
    if (dateKey(new Date(a.at)).slice(0, 7) >= month) moved.add(a.id)
  const seen = new Set<string>()
  const adjustments = [...(book.adjustments ?? [])]
  for (const [index, row] of rows.entries()) {
    try {
      const [name, u, raw, rate] = fields(row)
      const unit = units.find((x) => x === u)
      if (
        !unit ||
        !name ||
        name.length > 40 ||
        unsafe.test(name) ||
        seen.has(key(name))
      )
        throw Error('Check the product name, duplicate rows and unit.')
      seen.add(key(name))
      const count = quantity(raw, unit),
        price = paise(rate)
      if (!price) throw Error('Enter an amount above zero.')
      const old = lookup.get(key(name))
      if (!old) {
        products.push({
          id: crypto.randomUUID(),
          name,
          unit,
          opening: count,
          price,
          low: 0,
          since: month,
          openingRates: { [month]: price },
        })
        continue
      }
      if (old.unit !== unit || moved.has(old.id) || old.openingRates?.[month])
        throw Error(
          'Check the unit. This month may already have stock activity or an opening.',
        )
      const delta = count - current.get(old.id)!
      if (delta)
        adjustments.push({
          id: old.id,
          at: new Date(date + 'T12:00:00').toISOString(),
          reason: 'Monthly opening',
          openingMonth: month,
          delta,
        })
      products[products.indexOf(old)] = {
        ...old,
        price,
        openingRates: { ...old.openingRates, [month]: price },
      }
    } catch (e) {
      throw Error('Row ' + (index + 2) + ' · ' + (e as Error).message)
    }
  }
  const result = { ...book, products, adjustments }
  balance(result)
  return result
}

function csvName(name: string) {
  const safe = unsafe.test(name.trim()) ? "'" + name : name
  return /[",\r\n]/.test(safe) ? '"' + safe.replaceAll('"', '""') + '"' : safe
}
const rupees = (n: number) => (n / 100).toFixed(2)
export function stockCSV(book: Book, month: string) {
  const rows = new Map(
    (book.products ?? [])
      .filter((p) => !p.since || p.since <= month)
      .map((p) => [
        p.id,
        { p, start: p.opening, bought: 0, sold: 0, sales: 0, change: 0 },
      ]),
  )
  let unallocated = 0
  for (const [date, day] of Object.entries(book.days)) {
    const when = date.slice(0, 7)
    if (when > month) continue
    for (const entry of day.entries) {
      if (
        !entry.lines &&
        when === month &&
        (entry.kind === 'Sale' ||
          entry.kind === 'Credit sale' ||
          (entry.returnOf && entry.account))
      )
        unallocated += entry.returnOf ? -entry.amount : entry.amount
      for (const line of entry.lines ?? []) {
        const r = rows.get(line.id)
        if (!r) continue
        if (entry.returnOf) {
          if (when < month) {
            if (entry.resell) r.start += line.qty
          } else {
            r.sold -= line.qty
            r.sales -= lineTotal(line)
            if (!entry.resell) r.change -= line.qty
          }
          continue
        }
        const buy = entry.kind === 'Expense'
        if (when < month) r.start += buy ? line.qty : -line.qty
        else if (buy) r.bought += line.qty
        else {
          r.sold += line.qty
          r.sales += lineTotal(line)
        }
      }
    }
  }
  for (const a of book.adjustments ?? []) {
    const r = rows.get(a.id)
    if (!r) continue
    const when = a.openingMonth ?? dateKey(new Date(a.at)).slice(0, 7)
    if (when < month || a.openingMonth === month) r.start += a.delta
    else if (when === month) r.change += a.delta
  }
  const out = [
    'month,product,unit,opening_rate,opening,purchased,sold,sales_rupees,adjustments,closing',
  ]
  for (const { p, start, bought, sold, sales, change } of rows.values()) {
    const openingDate = Object.keys(p.openingRates ?? {})
      .filter((m) => m <= month)
      .sort()
      .at(-1)
    const rate = openingDate ? p.openingRates?.[openingDate] : undefined
    out.push(
      [
        month,
        csvName(p.name),
        p.unit,
        rate ? rupees(rate) : '',
        start / 1000,
        bought / 1000,
        sold / 1000,
        rupees(sales),
        change / 1000,
        (start + bought - sold + change) / 1000,
      ].join(','),
    )
  }
  if (unallocated)
    out.push(
      [
        month,
        'Amount-only sales',
        '',
        '',
        '',
        '',
        '',
        rupees(unallocated),
        '',
        '',
      ].join(','),
    )
  return '\uFEFF' + out.join('\r\n') + '\r\n'
}
