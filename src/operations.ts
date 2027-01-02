import type { Book, Day } from './ledger.ts'
import { amounts } from './payments.ts'
export type Handover = {
  label: string
  at: string
  cash: number
  expected: number
  review?: { cash: number; at: string }
}
export type Settlement = {
  gross: number
  refunds: number
  fees: number
  received: number
}
export type Reminder = {
  date: string
  time: string
  amount: number
  id: string
}
const money = (n: number) => Number.isSafeInteger(n) && n >= 0
const stamp = (v: string) =>
  typeof v === 'string' && Number.isFinite(Date.parse(v))
export function validOperations(d: Day) {
  const s = d.settlement
  if (
    s !== undefined &&
    (!s || ![s.gross, s.refunds, s.fees, s.received].every(money))
  )
    return false
  return (
    d.handovers === undefined ||
    (Array.isArray(d.handovers) &&
      d.handovers.every(
        (h) =>
          h &&
          typeof h.label === 'string' &&
          h.label.trim() &&
          h.label.length <= 32 &&
          stamp(h.at) &&
          money(h.cash) &&
          Number.isSafeInteger(h.expected) &&
          (h.review === undefined ||
            (h.review && money(h.review.cash) && stamp(h.review.at))),
      ))
  )
}
export function reconcile(d: Day, s: Settlement) {
  let gross = 0,
    refunds = 0
  for (const e of d.entries) {
    const n = amounts(e).upi
    if (n > 0) gross += n
    if (e.returnOf) refunds -= n
  }
  return {
    gross,
    refunds,
    grossGap: s.gross - gross,
    refundGap: s.refunds - refunds,
    bankGap: s.received - (s.gross - s.refunds - s.fees),
  }
}
export function settlementMismatch(d: Day) {
  if (!d.settlement) return false
  const v = reconcile(d, d.settlement)
  return !!(v.grossGap || v.refundGap || v.bankGap)
}
export function accountantCSV(book: Book, month: string) {
  const rows = [
    'date,time,type,amount_rupees,cash_change,upi_change,customer_credit_change,supplier_due_change,day_status',
  ]
  for (const date of Object.keys(book.days).sort()) {
    if (date.slice(0, 7) !== month) continue
    const day = book.days[date]
    for (const e of day.entries) {
      const { cash, upi } = amounts(e)
      const credit =
        e.kind === 'Credit sale'
          ? e.amount
          : e.kind === 'Collection' || (e.returnOf && e.account)
            ? -e.amount
            : 0
      const vendor = e.deferred ? e.amount : e.pays ? -e.amount : 0
      const kind = e.returnOf
        ? e.account
          ? 'Credit note'
          : 'Refund'
        : e.pays
          ? 'Supplier payment'
          : e.deferred
            ? 'Purchase on credit'
            : e.lines && e.kind === 'Expense'
              ? 'Purchase'
              : e.kind
      rows.push(
        [
          date,
          e.time,
          kind,
          ...[e.amount, cash, upi, credit, vendor].map((n) =>
            (n / 100).toFixed(2),
          ),
          day.locked ? 'closed' : 'open',
        ].join(','),
      )
    }
  }
  return rows.join('\r\n') + '\r\n'
}
export function summary(book: Book) {
  const dates = Object.keys(book.days).sort()
  const entries = dates.reduce((n, d) => n + book.days[d].entries.length, 0)
  return { last: dates.at(-1) ?? '—', entries }
}
