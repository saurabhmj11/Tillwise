import { amounts } from './payments.ts'
import {
  dateKey,
  shift,
  paise,
  updateDay,
  freshDay,
  type Book,
  type Channel,
  type Entry,
} from './ledger.ts'
import {
  balance,
  lineTotal,
  quantity,
  units,
  type Line,
  type Product,
} from './inventory.ts'
export { accounts } from './khata.ts'
const key = (s: string) =>
  s.normalize().trim().toLowerCase().replace(/\s+/g, ' ')
export function records(book: Book) {
  return Object.keys(book.days)
    .sort()
    .reverse()
    .flatMap((date) => book.days[date].entries.map((e) => ({ date, e })))
}
export function dues(b: Book) {
  const rows = records(b),
    paid = new Map<string, number>()
  for (const { e } of rows)
    if (e.pays) paid.set(e.pays, (paid.get(e.pays) ?? 0) + e.amount)
  return rows
    .filter((r) => r.e.deferred)
    .map((r) => ({ ...r, left: r.e.amount - (paid.get(r.e.id) ?? 0) }))
    .filter((r) => r.left)
}
function base(
  title: string,
  channel: Channel,
  kind: Entry['kind'],
  amount: number,
): Entry {
  return {
    id: crypto.randomUUID(),
    time: new Date().toTimeString().slice(0, 5),
    title,
    kind,
    amount,
    channel,
  }
}
export function post(b: Book, date: string, e: Entry) {
  const d = b.days[date] ?? freshDay()
  if (
    !Number.isSafeInteger(e.amount) ||
    e.amount < 1 ||
    e.amount > 9999999999 ||
    d.entries.some((x) => x.id === e.id)
  )
    throw Error('Check amount or duplicate entry.')
  return updateDay(b, date, {
    ...d,
    entries: [e, ...d.entries].sort((a, b) => b.time.localeCompare(a.time)),
  })
}
function total(lines: Line[]) {
  return lines.reduce((sum, l) => sum + lineTotal(l), 0)
}
export function invoice(
  b: Book,
  date: string,
  supplier: string,
  text: string,
  tender: Channel | 'credit',
  number: string,
) {
  if (
    !supplier.trim() ||
    supplier.trim().length > 40 ||
    !number.trim() ||
    number.length > 40
  )
    throw Error('Enter supplier and invoice number.')
  const products = [...(b.products ?? [])]
  const lines: Line[] = []
  const rows = text
    .trim()
    .split(/\r?\n/)
    .filter((r) => r.trim())
  if (!rows.length || rows.length > 250)
    throw Error('Use 1 to 250 product rows.')
  for (const [i, row] of rows.entries()) {
    const fields = row.trim().split(/[\s,]+/)
    const [u, q, c, s] = fields.splice(-4),
      name = fields.join(' ')
    const unit = units.find((v) => v === u)
    if (!unit || !name || name.length > 40 || /^[+=@-]/.test(name))
      throw Error('Check invoice row ' + (i + 1))
    const matches = products.filter((p) => key(p.name) === key(name))
    const old = matches[0]
    if (matches.length > 1 || (old && old.unit !== unit))
      throw Error('Check item name and unit.')
    const unitCost = paise(c),
      price = paise(s),
      qty = quantity(q, unit)
    if (!unitCost || !price || !qty) throw Error('Check invoice row ' + (i + 1))
    const p: Product = old
      ? { ...old, unitCost, price }
      : {
          id: crypto.randomUUID(),
          name,
          unit,
          opening: 0,
          price,
          unitCost,
          low: 0,
          since: date.slice(0, 7),
          openingRates: { [date.slice(0, 7)]: price },
        }
    if (old) products[products.indexOf(old)] = p
    else products.push(p)
    lines.push({ id: p.id, name: p.name, unit, qty, price: unitCost })
  }
  const e: Entry = {
    ...base(
      supplier.trim() + ' · ' + number.trim(),
      tender === 'upi' ? 'upi' : 'cash',
      'Expense',
      total(lines),
    ),
    lines,
    supplier: supplier.trim(),
    invoiceNo: number.trim(),
    deferred: tender === 'credit' ? true : undefined,
  }
  return post({ ...b, products }, date, e)
}
export function paySupplier(
  b: Book,
  date: string,
  id: string,
  amount: number,
  channel: Channel,
) {
  const r = dues(b).find((r) => r.e.id === id)
  if (!r || amount > r.left) throw Error('Check supplier balance.')
  return post(b, date, {
    ...base('Supplier · ' + r.e.title, channel, 'Expense', amount),
    pays: id,
  })
}
export function creditNote(
  book: Book,
  date: string,
  sale: Entry,
  amount: number,
) {
  if (sale.kind !== 'Credit sale' || !sale.account || sale.lines)
    throw Error('Check original sale and previous returns.')
  return post(book, date, {
    ...base(sale.account, 'cash', 'Expense', amount),
    account: sale.account,
    resell: false,
    returnOf: sale.id,
  })
}
export function remaining(sale: Entry, returns: Entry[]) {
  const qty = new Map<string, number>()
  let cash = amounts(sale).cash
  for (const e of returns) {
    if (e.returnOf !== sale.id) continue
    cash += amounts(e).cash
    for (const l of e.lines ?? []) qty.set(l.id, (qty.get(l.id) ?? 0) + l.qty)
  }
  return {
    cash,
    lines: (sale.lines ?? [])
      .map((l) => ({ ...l, qty: l.qty - (qty.get(l.id) ?? 0) }))
      .filter((l) => l.qty > 0),
  }
}
export function refund(
  b: Book,
  date: string,
  id: string,
  resell: boolean,
  quantities?: Record<string, number>,
) {
  const rows = records(b)
  const sale = rows.find(
    (r) =>
      r.e.id === id &&
      r.e.lines &&
      (r.e.kind === 'Sale' || r.e.kind === 'Credit sale'),
  )?.e
  if (!sale?.lines) throw Error('Select an item sale.')
  const left = remaining(
    sale,
    rows.map((r) => r.e),
  )
  const lines = left.lines
    .map((l) => ({
      ...l,
      qty: quantities
        ? Object.hasOwn(quantities, l.id)
          ? quantities[l.id]
          : 0
        : l.qty,
    }))
    .filter((l) => l.qty !== 0)
  const amount = total(lines)
  if (!amount) throw Error('Check return quantity.')
  const upi = sale.account ? 0 : Math.max(0, amount - left.cash)
  return post(b, date, {
    ...base(
      'Refund · ' + sale.title,
      upi === amount ? 'upi' : 'cash',
      'Expense',
      amount,
    ),
    account: sale.account,
    splitUpi: upi && upi < amount ? upi : undefined,
    lines,
    returnOf: id,
    resell,
  })
}
function line(p: Product, qty: number): Line {
  return {
    id: p.id,
    name: p.name,
    unit: p.unit,
    qty,
    price: p.price,
    unitCost: p.unitCost,
  }
}
export function basket(lines: Line[], channel: Channel): Entry {
  return {
    ...base(
      lines.map((l) => l.name + ' × ' + l.qty / 1000).join(' · '),
      channel,
      'Sale',
      total(lines),
    ),
    lines,
  }
}
export function suggest(b: Book, amount: number) {
  const stock = balance(b),
    map = new Map(stock.map((p) => [p.id, p]))
  const result = new Map<string, Entry>()
  function offer(lines: Line[]) {
    if (!lines.length || lines.some((l) => (map.get(l.id)?.left ?? 0) < l.qty))
      return
    try {
      if (total(lines) === amount)
        result.set(
          JSON.stringify(lines.map((l) => [l.id, l.qty]).sort()),
          basket(lines, 'upi'),
        )
    } catch {
      return
    }
  }
  for (const { e } of records(b).slice(0, 300))
    if (e.kind === 'Sale' && e.lines && e.amount === amount)
      offer(e.lines.map((l) => line(map.get(l.id)!, l.qty)))
  for (const p of stock)
    if (amount % p.price === 0 && amount / p.price <= 100)
      offer([line(p, (amount / p.price) * 1000)])
  return [...result.values()]
}
export function insights(b: Book, date: string) {
  const rows = records(b).filter((r) => r.date <= date)
  const start = shift(date, -13)
  const counts = new Map<string, number>(),
    costs = new Map<
      string,
      { cost: number; supplier: string; date: string }[]
    >()
  const sales = rows.filter(
    (r) => r.date >= start && ['Sale', 'Credit sale'].includes(r.e.kind),
  )
  const coverage = sales.length
    ? Math.floor((100 * sales.filter((r) => r.e.lines).length) / sales.length)
    : 0
  const days = new Set(
    rows
      .filter(
        (r) => r.date >= start && ['Sale', 'Credit sale'].includes(r.e.kind),
      )
      .map((r) => r.date),
  )
  for (const { date: d, e } of rows)
    for (const l of e.lines ?? []) {
      if (e.kind === 'Expense' && !e.returnOf) {
        const list = costs.get(l.id) ?? []
        list.push({ cost: l.price, supplier: e.supplier ?? '—', date: d })
        costs.set(l.id, list)
      } else if (d >= start)
        counts.set(
          l.id,
          (counts.get(l.id) ?? 0) + (e.returnOf ? -l.qty : l.qty),
        )
    }
  return balance(b).map((p) => {
    const sold = counts.get(p.id) ?? 0
    const reliable =
      coverage === 100 &&
      days.size >= 3 &&
      (p.countedOn
        ? p.countedOn >= start && p.countedOn <= date
        : p.opening === 0 && (costs.get(p.id)?.at(-1)?.date ?? '') >= start)
    const daily = reliable && sold > 0 ? sold / days.size : 0
    const history = costs.get(p.id) ?? []
    const step = ['pc', 'pack'].includes(p.unit) ? 1000 : 1
    const order = Math.max(
      0,
      Math.ceil((Math.max(p.low, daily * 3) - p.left) / step) * step,
    )
    return {
      ...p,
      history,
      coverage,
      days: daily ? Math.floor(p.left / daily) : null,
      order: reliable ? order : 0,
      sold,
      expiring: !!(p.left && p.expiry && p.expiry <= shift(date, 7)),
      increase: history.length >= 2 ? history[0].cost - history[1].cost : 0,
    }
  })
}
export function interpret(b: Book, input: string) {
  const words: Record<string, string> = {
    एक: '1',
    दो: '2',
    तीन: '3',
    चार: '4',
    पांच: '5',
    पाँच: '5',
    दस: '10',
    one: '1',
    two: '2',
    three: '3',
    ek: '1',
    do: '2',
    teen: '3',
  }
  const s = input
    .trim()
    .replace(/[०-९]/g, (x) => String(x.charCodeAt(0) - 2406))
    .replace(/₹|रुपये|रुपए|\brs\.?\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map((w) => words[w.toLowerCase()] ?? w)
    .join(' ')
  const channel = / (upi|यूपीआई)$/i.test(s) ? 'upi' : 'cash'
  const text = s.replace(/ (cash|कैश|नकद|upi|यूपीआई)$/i, '').trim()
  const account = text.match(
    /^(.+?)\s+(?:को |ने |ko |ne )?(\d+(?:\.\d{1,2})?)\s+(उधार|उधार दिया|udhaar|udhar|credit|वापस दिए|जमा|paid|repaid)$/i,
  )
  if (account) {
    const label = account[1].trim()
    if (label.length > 32 || !label) throw Error('Check customer label.')
    return {
      ...base(
        label,
        channel,
        /जमा|वापस|paid/i.test(account[3]) ? 'Collection' : 'Credit sale',
        paise(account[2]),
      ),
      account: label,
    }
  }
  const expense = text.match(
    /^(\d+(?:\.\d{1,2})?) (.+ )?(खर्च|expense|kharch)$/i,
  )
  if (expense)
    return base(
      expense[2]?.trim() || 'Expense',
      channel,
      'Expense',
      paise(expense[1]),
    )
  if (!/ (cash|कैश|नकद|upi|यूपीआई)$/i.test(s))
    throw Error('Use the examples below. Check product names and payment type.')
  if (/^\d+(\.\d{1,2})?$/.test(text))
    return base('Sale', channel, 'Sale', paise(text))
  const lines = text.split(/\s+(?:and|aur|और)\s+|,\s*/i).map((chunk) => {
    const m = chunk.match(/^(\d+(?:\.\d{1,3})?) (.+)$/)
    const found = b.products?.filter(
      (p) =>
        m &&
        (key(p.name) === key(m[2]) ||
          (!!p.alias && key(p.alias) === key(m[2]))),
    )
    if (!m || found?.length !== 1)
      throw Error(
        'Use the examples below. Check product names and payment type.',
      )
    return line(found[0], quantity(m[1], found[0].unit))
  })
  return basket(lines, channel)
}

// Prepare editable rows only. Leave ambiguous OCR text visible for manual checking.
export function photoRows(b: Book, text: string) {
  const catalogue = new Map<string, Product[]>()
  for (const p of b.products ?? []) {
    for (const label of [p.name, p.barcode, p.alias].filter(
      Boolean,
    ) as string[]) {
      const id = key(label)
      catalogue.set(id, [...(catalogue.get(id) ?? []), p])
    }
  }
  return text
    .split(/\r?\n/)
    .map((raw) => {
      const clean = raw.trim().replace(/₹\s*/g, '').replace(/\s+/g, ' ')
      const m = clean.match(
        /^(.+?) (pcs?|packs?|kg|l) (\d+(?:\.\d{1,3})?) (\d+(?:\.\d\d?)?)(?: (\d+(?:\.\d\d?)?))?$/i,
      )
      if (!m) return raw
      const matches = catalogue.get(key(m[1])) ?? []
      const old = matches.length === 1 ? matches[0] : undefined
      const unit = m[2].toLowerCase().replace(/s$/, '').replace(/^l$/, 'L')
      if ((!m[5] && !old) || matches.length > 1 || (old && old.unit !== unit))
        return raw
      return [
        old?.name ?? m[1],
        unit,
        m[3],
        m[4],
        m[5] ?? (old!.price / 100).toFixed(2),
      ].join(' ')
    })
    .join('\n')
}
