import { settlementMismatch } from './operations.ts'
import { summarize } from './ledger.ts'
import type { Book, Day } from './ledger.ts'
import { money } from './money.ts'

// Offline rules only. Every proposed change still goes through the normal dialogs.
export function closingAgent(day: Day) {
  const totals = summarize(day)
  const checks = [
    { label: 'Cash counted', done: day.cash !== null },
    { label: 'UPI total entered', done: day.upi !== null },
    {
      label: 'Channels balanced',
      done: totals.counted !== null && !totals.mismatch,
    },
    { label: 'Closing report saved', done: day.locked },
  ]
  const receipts = !day.receiptCheck
    ? 'Receipts not checked'
    : totals.issueCount
      ? 'Receipts need review'
      : 'Receipt comparison complete'
  if (day.locked)
    return { checks, receipts, action: 'Closing report', label: 'Read report' }
  if (day.cash === null)
    return { checks, receipts, action: 'Cash count', label: 'Enter cash count' }
  if (day.upi === null)
    return { checks, receipts, action: 'UPI total', label: 'Enter UPI total' }
  if (totals.mismatch)
    return {
      checks,
      receipts,
      action: 'Review difference',
      label: 'Review amounts',
    }
  if (totals.issueCount)
    return {
      checks,
      receipts,
      action: 'Receipt discrepancies',
      label: 'Inspect receipts',
    }
  return { checks, receipts, action: 'Close day', label: 'Close this day' }
}

export type TrackedDay = {
  date: string
  status: 'open' | 'overdue' | 'closed'
  issues: string[]
  financial: boolean
}

// Track the current version of each day, never its superseded report snapshots.
export function trackingAgent(book: Book, today: string): TrackedDay[] {
  const items: TrackedDay[] = []
  for (const [date, day] of Object.entries(book.days)) {
    if (date > today) continue
    const s = summarize(day)
    const issues: string[] = []
    for (const [name, diff] of [
      ['Cash', s.cashDiff],
      ['UPI', s.upiDiff],
    ] as const) {
      if (diff)
        issues.push(
          name +
            ' is ' +
            money(Math.abs(diff)) +
            (diff < 0 ? ' short' : ' over'),
        )
    }
    if (settlementMismatch(day)) issues.push('Settlement difference')
    if (
      day.handovers?.some(
        (h) => !h.review || h.cash !== h.expected || h.cash !== h.review.cash,
      )
    )
      issues.push('Check handover')
    if (s.issueCount)
      issues.push(
        s.issueCount +
          ' unverified receipt ' +
          (s.issueCount === 1 ? 'group' : 'groups'),
      )
    const started =
      day.entries.length || day.opening || day.cash !== null || day.upi !== null
    const overdue = date < today && !day.locked && started
    if (overdue) {
      if (day.cash === null) issues.push('Cash count missing')
      if (day.upi === null) issues.push('UPI total missing')
      if (!issues.length) issues.push('Counts entered, day still open')
    }
    if (issues.length)
      items.push({
        date,
        issues,
        financial: s.requiresNote,
        status: day.locked ? 'closed' : overdue ? 'overdue' : 'open',
      })
  }
  return items
}

// One notification per date. A new status at midnight renews a read alert.
export function alertAgent(items: TrackedDay[], reads: Book['alertReads']) {
  const alerts = items.map((item) => ({
    ...item,
    read: reads?.[item.date] === item.status,
  }))
  alerts.sort(
    (a, b) =>
      Number(a.read) - Number(b.read) ||
      Number(b.financial) - Number(a.financial) ||
      a.date.localeCompare(b.date),
  )
  return { alerts, unread: alerts.filter((a) => !a.read).length }
}

export function markRead(book: Book, item: TrackedDay): Book {
  return {
    ...book,
    alertReads: { ...book.alertReads, [item.date]: item.status },
  }
}
