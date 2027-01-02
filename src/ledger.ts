import {
  validOperations,
  settlementMismatch,
  type Settlement,
  type Handover,
  type Reminder,
} from './operations.ts'
import { amounts, validPayment } from './payments.ts'
import { accounts } from './khata.ts'
import { balance, type Product, type Line } from './inventory.ts'
export type Channel = 'cash' | 'upi'
export type Kind =
  'Sale' | 'Credit sale' | 'Collection' | 'Expense' | 'Cash in' | 'Cash out'
export type Entry = {
  splitUpi?: number
  dueOn?: string
  invoiceNo?: string
  deferred?: boolean
  pays?: string
  returnOf?: string
  resell?: boolean
  supplier?: string
  account?: string
  lines?: Line[]
  id: string
  time: string
  title: string
  kind: Kind
  channel: Channel
  amount: number
}
export type ReceiptIssue = {
  time: string
  amount: number
  reason: 'Ambiguous' | 'Receipt only' | 'Ledger only'
  receipts: number
  upi: number
}
export type ReceiptCheck = { pairs: number; issues: ReceiptIssue[] }
export type Change = {
  at: string
  reason: string
  before?: Entry
  after?: Entry
  opening?: [number, number]
}
export type Day = {
  settlement?: Settlement
  handovers?: Handover[]
  history?: Change[]
  opening: number
  cash: number | null
  upi: number | null
  entries: Entry[]
  locked: boolean
  receiptCheck?: ReceiptCheck
  corrections?: {
    entryId?: string
    kind?: Kind
    title: string
    time: string
    amount: number
    checkedAt: string
  }[]
}
export type Report = {
  shop: string
  date: string
  closedAt: string
  day: Day
  note: string
  reopened?: string
}
export type Book = {
  reminders?: Reminder[]
  favourites?: string[]
  quietBelow?: number
  products?: Product[]
  adjustments?: {
    openingMonth?: string
    id: string
    delta: number
    reason: string
    at: string
  }[]
  name: string
  days: Record<string, Day>
  reports: Report[]
  alertReads?: Record<string, 'open' | 'overdue' | 'closed'>
}

export const freshDay = (): Day => ({
  opening: 0,
  cash: null,
  upi: null,
  entries: [],
  locked: false,
})
export const freshBook = (name: string): Book => ({
  name,
  days: {},
  reports: [],
})

export function dateKey(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}

export function shift(key: string, days: number) {
  const d = new Date(key + 'T12:00')
  d.setDate(d.getDate() + days)
  return dateKey(d)
}

export function paise(value: string) {
  const grouped = /^(\d{1,2}(,\d{2})*,\d{3}|\d{1,3}(,\d{3})+)(?=\.|$)/
  const normalized = value.trim().replace(grouped, (s) => s.replaceAll(',', ''))
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(normalized))
    throw Error('Enter 0 to 99,999,999.99 with up to two decimal places.')
  const [whole, fraction = ''] = normalized.split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}

export function summarize(day: Day) {
  let cash = day.opening,
    upi = 0,
    sales = 0,
    credit = 0,
    collections = 0,
    drawer = 0,
    expenses = 0
  for (const entry of day.entries) {
    const { amount, kind } = entry
    if (entry.deferred) continue
    if (kind === 'Credit sale' || (entry.returnOf && entry.account)) {
      credit += entry.returnOf ? -amount : amount
      continue
    }
    if (kind === 'Sale') sales += amount
    if (kind === 'Collection') collections += amount
    if (entry.returnOf) sales -= amount
    else if (kind === 'Expense') expenses += amount
    const delta = amounts(entry)
    if (kind === 'Cash in' || kind === 'Cash out') drawer += delta.cash
    cash += delta.cash
    upi += delta.upi
  }
  const cashDiff = day.cash === null ? null : day.cash - cash
  const upiDiff = day.upi === null ? null : day.upi - upi
  const counted =
    day.cash !== null && day.upi !== null ? day.cash + day.upi : null
  const issueCount = day.receiptCheck?.issues.length ?? 0
  const mismatch = Boolean(cashDiff || upiDiff)
  return {
    cash,
    upi,
    sales,
    credit,
    collections,
    expenses,
    ...(drawer ? { drawer } : {}),
    expected: cash + upi,
    counted,
    cashDiff,
    upiDiff,
    variance: counted === null ? null : counted - cash - upi,
    mismatch,
    issueCount,
    requiresNote:
      mismatch ||
      issueCount > 0 ||
      settlementMismatch(day) ||
      !!day.handovers?.some(
        (h) => h.cash !== h.expected || h.review?.cash !== h.cash,
      ),
  }
}

function validCorrections(previous: Day | undefined, day: Day) {
  if (!day.corrections?.length) return day
  const entries = new Map(day.entries.map((e) => [e.id, e]))
  const corrections = day.corrections.filter((c) => {
    const matches = (e: Entry) =>
      !e.deferred &&
      e.channel === 'upi' &&
      e.kind !== 'Credit sale' &&
      e.title === c.title &&
      e.time === c.time &&
      (e.kind === 'Expense' ? -e.amount : e.amount) === c.amount
    if (c.entryId !== undefined) {
      const e = entries.get(c.entryId)
      return e && matches(e) && e.kind === c.kind
    }
    // Older releases had no entry ID. Never transfer an old claim to a lookalike.
    const candidates = (previous ?? day).entries.filter(matches)
    if (candidates.length !== 1) return false
    const e = entries.get(candidates[0].id)
    return e && matches(e) && e.kind === candidates[0].kind
  })
  return { ...day, corrections }
}

function sameEntries(a: Entry[], b: Entry[]) {
  return (
    a === b ||
    (a.length === b.length &&
      a.every((e, i) => {
        const other = b[i]
        return (
          e.id === other.id &&
          e.deferred === other.deferred &&
          e.kind === other.kind &&
          e.channel === other.channel &&
          e.splitUpi === other.splitUpi &&
          e.amount === other.amount &&
          e.time === other.time &&
          e.title === other.title
        )
      }))
  )
}

// Stored objects have unordered fields. Lists keep their recorded order.
function sameContent(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (Array.isArray(a))
    return (
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((value, i) => sameContent(value, b[i]))
    )
  if (
    !a ||
    !b ||
    typeof a !== 'object' ||
    typeof b !== 'object' ||
    Array.isArray(b)
  )
    return false
  const left = a as Record<string, unknown>
  const right = b as Record<string, unknown>
  // Optional fields set to undefined disappear when a book is saved.
  const keys = new Set([...Object.keys(left), ...Object.keys(right)])
  for (const key of keys) if (!sameContent(left[key], right[key])) return false
  return true
}

// Reading a notification never edits a day. A changed day needs a fresh review.
function clearRead(book: Book, date: string): Book {
  if (!book.alertReads?.[date]) return book
  const alertReads = { ...book.alertReads }
  delete alertReads[date]
  return { ...book, alertReads }
}

export function updateDay(
  book: Book,
  date: string,
  day: Day,
  comparison?: ReceiptCheck,
  reason?: string,
) {
  const previous = book.days[date]
  if (previous?.locked) throw Error('Reopen the day before editing.')
  if (day.opening < 0 || (day.cash ?? 0) < 0)
    throw Error('Cash cannot be negative.')
  if (!validOperations(day)) throw Error('Check settlement or handover.')
  if (day.entries.some((e) => !validPayment(e) || (e.dueOn && e.dueOn < date)))
    throw Error('Check payment or due date.')
  const next = { ...validCorrections(previous, day) }
  if (previous) {
    const changes: Change[] = []
    const at = new Date().toISOString()
    const why =
      reason?.trim() ||
      (comparison ? 'Confirmed receipt correction' : 'Record updated')
    const byId = new Map(next.entries.map((e) => [e.id, e]))
    for (const before of previous.entries) {
      const after = byId.get(before.id)
      if (!sameContent(before, after))
        changes.push({ at, reason: why, before, after })
    }
    if (previous.opening !== next.opening)
      changes.push({
        at,
        reason: why,
        opening: [previous.opening, next.opening],
      })
    if (changes.length || previous.history)
      next.history = [...(previous.history ?? []), ...changes]
  }
  // Only a fresh CSV comparison may attest to a changed ledger or UPI count.
  if (comparison) next.receiptCheck = comparison
  else if (
    previous &&
    (previous.upi !== next.upi || !sameEntries(previous.entries, next.entries))
  )
    delete next.receiptCheck
  // Compare the persisted day after receipt and correction cleanup. A no-op
  // save should not ask the owner to acknowledge the same alert again.
  if (previous && !sameEntries(previous.entries, next.entries))
    delete next.settlement
  if (previous && book.alertReads?.[date] && sameContent(previous, next))
    return book
  const result = {
    ...clearRead(book, date),
    days: { ...book.days, [date]: next },
  }
  balance(result)
  accounts(result)
  return result
}

export function closeDay(book: Book, date: string, note: string): Book {
  const day = book.days[date] ?? freshDay()
  const summary = summarize(day)
  if (summary.counted === null) throw Error('Count both channels first.')
  if (summary.issueCount && !note.trim())
    throw Error('Explain the unverified receipts before closing.')
  if (summary.mismatch && !note.trim())
    throw Error('Explain the difference before closing.')
  if (day.handovers?.some((h) => !h.review))
    throw Error('Review the cash handover before closing.')
  if (summary.requiresNote && !note.trim())
    throw Error('Explain the settlement or handover difference.')
  const next = updateDay(book, date, { ...day, locked: true })
  const report = {
    shop: book.name,
    date,
    closedAt: new Date().toISOString(),
    day: next.days[date],
    note: note.trim(),
  }
  return { ...next, reports: [report, ...book.reports] }
}

export function reopenDay(book: Book, date: string, reason: string): Book {
  if (!reason.trim()) throw Error('Enter a reason to reopen this day.')
  const day = book.days[date]
  if (!day?.locked) throw Error('This day is already open.')
  const reports = book.reports.map((r) =>
    r.date === date && !r.reopened ? { ...r, reopened: reason.trim() } : r,
  )
  return {
    ...clearRead(book, date),
    days: { ...book.days, [date]: { ...day, locked: false } },
    reports,
  }
}

export function demoDay(): Day {
  const rows: [string, string, Kind, Channel, number][] = [
    ['19:42', 'Grocery sale', 'Sale', 'upi', 850],
    ['19:28', 'Ravi Kumar', 'Collection', 'cash', 650],
    ['19:10', 'Milk & dairy', 'Sale', 'cash', 200],
    ['18:55', 'Delivery charges', 'Expense', 'cash', 120],
    ['18:20', 'Anita Singh', 'Credit sale', 'cash', 480],
    ['17:45', 'Household essentials', 'Sale', 'upi', 2150],
    ['16:30', 'Rice & pulses', 'Sale', 'cash', 1450],
    ['15:20', 'Groceries', 'Sale', 'cash', 2000],
    ['14:35', 'Cooking oil', 'Sale', 'upi', 1750],
    ['13:30', 'Pantry supplies', 'Sale', 'upi', 4150],
    ['12:45', 'Vegetables', 'Sale', 'cash', 500],
    ['11:15', 'Transport', 'Expense', 'cash', 500],
    ['10:30', 'Catering supplies', 'Sale', 'upi', 6000],
    ['09:50', 'Staples', 'Sale', 'cash', 3500],
  ]
  return {
    opening: 200000,
    cash: 948000,
    upi: 1490000,
    locked: false,
    entries: rows.map(([time, title, kind, channel, amount], i) => ({
      id: String(i),
      time,
      title,
      kind,
      channel,
      amount: amount * 100,
    })),
  }
}

export function demoBook(today: string): Book {
  const book = freshBook('Sharma Kirana')
  book.products = [
    {
      id: 'milk',
      name: 'Milk • 500 ml',
      unit: 'pack',
      price: 3000,
      opening: 12000,
      low: 4000,
    },
    {
      id: 'rice',
      name: 'Rice',
      unit: 'kg',
      price: 6550,
      opening: 8500,
      low: 3000,
    },
    {
      id: 'soap',
      name: 'Bath soap',
      unit: 'pc',
      price: 4500,
      opening: 2000,
      low: 3000,
    },
  ]
  book.days[today] = demoDay()
  const yesterday = shift(today, -1)
  book.days[yesterday] = {
    ...freshDay(),
    opening: 100000,
    cash: 450000,
    upi: 600000,
    entries: book.days[today].entries.slice(-2),
  }
  return closeDay(book, yesterday, 'Both channels checked at the counter.')
}
