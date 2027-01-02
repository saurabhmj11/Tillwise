import { amounts } from './payments.ts'
import { summarize, type Day, type Entry } from './ledger.ts'

export type Rule =
  | 'opening'
  | 'toUpi'
  | 'toCash'
  | 'receipts'
  | 'changed'
  | 'duplicate'
  | 'amount'
  | 'direction'
  | 'zero'
  | 'swap'
  | 'missingOut'
  | 'missingIn'
export type Hint = {
  rule: Rule
  count: number
  id?: string
  amount?: number
  time?: string
  receiptTime?: string
}
const minutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3))
const effect = (e?: Entry) => (e ? amounts(e).cash : 0)
function swapped(e: number, g: number) {
  const digits = String(Math.abs(e)).padStart(3, '0')
  // Include paise, but never invent leading digits.
  for (let i = 1; i < digits.length; i++) {
    const diff = Number(digits[i]) - Number(digits[i - 1])
    if (Math.sign(e) * diff * 9 * 10 ** (digits.length - i - 1) === g)
      return true
  }
  return false
}

export function checks(
  day: Day,
  previousCash?: number,
  quietBelow = 0,
): Hint[] {
  const { cashDiff: g, upiDiff: u } = summarize(day)
  const issues = day.receiptCheck?.issues ?? []
  const out: Hint[] = []
  const active =
    !!g &&
    Math.abs(g) >= quietBelow &&
    !!(day.entries.length || day.history?.some((h) => h.before))
  const used = new Set<string>()
  function group(rule: Rule, rows: Entry[], receiptTime?: string) {
    if (!rows.length) return
    const single = rows.length === 1 ? rows[0] : undefined
    out.push({
      rule,
      count: rows.length,
      id: single?.id,
      time: single?.time,
      amount: rows.every((e) => !e.splitUpi && e.amount === rows[0].amount)
        ? rows[0].amount
        : undefined,
      receiptTime,
    })
    for (const row of rows) used.add(row.id)
  }
  if (active && previousCash != null && previousCash !== day.opening)
    out.push({ rule: 'opening', count: 1, amount: previousCash })
  if (active && g && u === -g && issues.length) {
    if (g < 0) {
      const receipts = issues.filter(
        (i) =>
          i.reason === 'Receipt only' && i.receipts === 1 && i.amount === -g,
      )
      const candidates = day.entries.filter(
        (e) =>
          e.kind === 'Sale' &&
          !e.splitUpi &&
          effect(e) === -g &&
          receipts.some(
            (r) => Math.abs(minutes(r.time) - minutes(e.time)) <= 30,
          ),
      )
      const nearby = receipts.filter((r) =>
        candidates.some(
          (e) => Math.abs(minutes(r.time) - minutes(e.time)) <= 30,
        ),
      )
      if (nearby.length === 1) group('toUpi', candidates, nearby[0].time)
    } else {
      group(
        'toCash',
        day.entries.filter(
          (e) =>
            e.kind === 'Sale' &&
            e.channel === 'upi' &&
            e.amount === g &&
            issues.some(
              (i) =>
                i.reason === 'Ledger only' &&
                i.time === e.time &&
                i.amount === g,
            ),
        ),
      )
    }
  }
  const specific = out.some((h) => h.rule === 'toUpi' || h.rule === 'toCash')
  if (issues.length && (!specific || issues.length > 1))
    out.push({ rule: 'receipts', count: issues.length })
  if (!active || !g) return out
  const changes =
    day.history?.filter(
      (h) =>
        (h.opening
          ? h.opening[1] - h.opening[0]
          : effect(h.after) - effect(h.before)) === -g,
    ) ?? []
  if (changes.length) out.push({ rule: 'changed', count: changes.length })
  const matching = day.entries.filter((e) => effect(e) === -g)
  const ordered = [...matching].sort((a, b) => a.time.localeCompare(b.time))
  const close = (a: Entry, b?: Entry) =>
    !!b &&
    a.kind === b.kind &&
    Math.abs(minutes(a.time) - minutes(b.time)) <= 10
  const duplicates = new Set<string>()
  const last = new Map<string, Entry>()
  for (const e of ordered) {
    const prev = last.get(e.kind)
    if (prev && close(e, prev)) {
      duplicates.add(e.id)
      duplicates.add(prev.id)
    }
    last.set(e.kind, e)
  }
  // Count all entries satisfying each rule, even if a stronger card uses one.
  function offer(rule: Rule, rows: Entry[]) {
    if (rows.some((e) => !used.has(e.id))) group(rule, rows)
  }
  offer(
    'duplicate',
    matching.filter((e) => duplicates.has(e.id)),
  )
  offer('amount', matching)
  offer(
    'direction',
    day.entries.filter((e) => 2 * effect(e) === -g),
  )
  offer(
    'zero',
    day.entries.filter((e) => 9 * effect(e) === -10 * g || 9 * effect(e) === g),
  )
  offer(
    'swap',
    day.entries.filter((e) => swapped(effect(e), g)),
  )
  if (!out.some((h) => h.rule !== 'receipts'))
    out.push({ rule: g < 0 ? 'missingOut' : 'missingIn', count: 0 })
  return out.slice(0, 3)
}
