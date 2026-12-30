import test from 'node:test'
import assert from 'node:assert/strict'
import {
  closingAgent,
  trackingAgent,
  alertAgent,
  markRead,
} from '../src/agents.ts'
import {
  freshBook,
  type ReceiptCheck,
  freshDay,
  closeDay,
  reopenDay,
  updateDay,
} from '../src/ledger.ts'

const date = '2026-12-31'
const today = '2027-01-01'
const shop = freshBook('Sample')
const day = { ...freshDay(), opening: 50000, cash: 30000, upi: 20000 }
const current = updateDay(shop, date, day)
const inbox = (book: typeof shop, now = date) =>
  alertAgent(trackingAgent(book, now), book.alertReads)

test('closing agent checks for missing counts, accepts zero and never infers a receipt match', () => {
  assert.equal(closingAgent(freshDay()).action, 'Cash count')
  assert.equal(closingAgent({ ...freshDay(), cash: 0 }).action, 'UPI total')
  const plan = closingAgent({ ...freshDay(), cash: 0, upi: 0 })
  assert.equal(plan.action, 'Close day')
  assert.equal(plan.receipts, 'Receipts not checked')
  assert.equal(closingAgent(day).action, 'Review difference')
})
test('offsetting differences share one alert, acknowledgement expires at midnight and after edits', () => {
  const { alerts, unread } = inbox(current)
  assert.equal(unread, 1)
  assert.deepEqual(alerts[0].issues, ['Cash is ₹200 short', 'UPI is ₹200 over'])
  const read = markRead(current, alerts[0])
  assert.equal(inbox(read).unread, 0)
  assert.equal(inbox(read).alerts.length, 1)
  assert.equal(inbox(read, today).unread, 1)
  assert.equal(inbox(updateDay(read, date, { ...day, cash: 40000 })).unread, 1)
  assert.deepEqual(read.days, current.days)
  assert.deepEqual(read.reports, current.reports)
})
test('saving an unchanged count or repeating a comparison preserves acknowledgement', () => {
  const check = { pairs: 0, issues: [] }
  const compared = updateDay(current, date, day, check)
  const read = markRead(compared, inbox(compared).alerts[0])
  const saved = updateDay(read, date, { ...read.days[date], cash: day.cash })
  assert.equal(inbox(saved).unread, 0)
  const repeated = updateDay(
    saved,
    date,
    saved.days[date],
    structuredClone(check),
  )
  assert.deepEqual(inbox(repeated), inbox(read))
  const changed = updateDay(repeated, date, repeated.days[date], {
    pairs: 0,
    issues: [
      {
        time: '10:00',
        amount: 20000,
        reason: 'Receipt only',
        receipts: 1,
        upi: 0,
      },
    ],
  })
  assert.equal(inbox(changed).unread, 1)
})

test('reordered receipt fields stay read but changed values renew the alert', () => {
  const issue = {
    time: '10:00',
    amount: 20000,
    reason: 'Receipt only' as const,
    receipts: 1,
    upi: 0,
  }
  const compared = updateDay(current, date, day, { pairs: 0, issues: [issue] })
  const read = markRead(compared, inbox(compared).alerts[0])
  const repeat = (check: ReceiptCheck) =>
    inbox(updateDay(read, date, read.days[date], check)).unread
  assert.equal(repeat({ issues: [issue], pairs: 0 }), 0)
  const reordered = {
    upi: 0,
    receipts: 1,
    reason: issue.reason,
    amount: 20000,
    time: '10:00',
  }
  assert.equal(repeat({ pairs: 0, issues: [reordered] }), 0)
  assert.equal(repeat({ pairs: 1, issues: [issue] }), 1)
  assert.equal(repeat({ pairs: 0, issues: [{ ...issue, amount: 20100 }] }), 1)
})

test('closed issues stay visible until corrected, earlier reports stay intact', () => {
  const closed = closeDay(current, date, 'Recheck')
  assert.equal(inbox(closed).alerts[0].status, 'closed')
  assert.equal(closingAgent(closed.days[date]).action, 'Closing report')
  const read = markRead(closed, inbox(closed).alerts[0])
  const reopened = reopenDay(read, date, 'Recount')
  assert.equal(inbox(reopened).unread, 1)
  const corrected = updateDay(reopened, date, { ...day, cash: 50000, upi: 0 })
  assert.equal(inbox(corrected).alerts.length, 0)
  assert.equal(corrected.reports[0].day.cash, 30000)
  assert.equal(closed.reports[0].reopened, undefined)
})
test('a balanced count with unresolved receipts takes priority over an unclosed past day', () => {
  const check = {
    pairs: 0,
    issues: [
      {
        time: '10:00',
        amount: 30000,
        reason: 'Ambiguous' as const,
        receipts: 2,
        upi: 1,
      },
    ],
  }
  const pending = updateDay(shop, date, { ...freshDay(), opening: 100 })
  const balanced = updateDay(
    pending,
    today,
    { ...freshDay(), cash: 0, upi: 0 },
    check,
  )
  assert.equal(
    closingAgent(balanced.days[today]).action,
    'Receipt discrepancies',
  )
  const list = inbox(balanced, today)
  assert.equal(list.unread, 2)
  assert.equal(list.alerts[0].date, today)
  assert.deepEqual(list.alerts[1].issues, [
    'Cash count missing',
    'UPI total missing',
  ])
  assert.equal(inbox(shop, today).alerts.length, 0)
  assert.equal(inbox(updateDay(shop, date, freshDay()), today).alerts.length, 0)
})
test('an open balanced day becomes overdue and drops out after closing', () => {
  const open = updateDay(shop, date, { ...freshDay(), cash: 0, upi: 0 })
  assert.equal(inbox(open).unread, 0)
  assert.equal(inbox(open, today).alerts[0].status, 'overdue')
  assert.equal(inbox(closeDay(open, date, ''), today).unread, 0)
})
