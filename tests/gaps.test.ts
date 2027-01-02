import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  freshBook,
  freshDay,
  updateDay,
  closeDay,
  reopenDay,
  summarize,
  type Entry,
  type Day,
} from '../src/ledger.ts'
import { checks } from '../src/gaps.ts'

const date = '2026-12-15'
const entry = (amount: number, id = 'a', time = '12:00'): Entry => ({
  amount,
  id,
  time,
  title: 'Private',
  kind: 'Sale',
  channel: 'cash',
})
const day = (amount: number, gap: number): Day => ({
  ...freshDay(),
  opening: 100000,
  entries: [entry(amount)],
  cash: 100000 + amount + gap,
  upi: 0,
})
const hints = (d: Day, limit = 0) =>
  checks(d, undefined, limit).map((x) => x.rule)
test('single signed effects only, exact to the paise', () => {
  for (const [value, gap, rule] of [
    [1000, -2000, 'direction'],
    [15000, -13500, 'zero'],
    [1500, 13500, 'zero'],
    [5400, -900, 'swap'],
    [1234, 9, 'swap'],
  ] as const) {
    assert.ok(hints(day(value, gap)).includes(rule))
    assert.ok(!hints(day(value, gap + 1)).includes(rule))
  }
  const d = day(5000, 5000)
  assert.ok(!hints(d).includes('amount'))
  d.entries[0].kind = 'Expense'
  d.cash = 100000
  assert.ok(hints(d).includes('amount'))
  assert.deepEqual(hints(d, 5001), [])
  assert.ok(hints(d, 5000).includes('amount'))
  assert.deepEqual(hints({ ...freshDay(), cash: 100 }), [])
})
test('group ambiguity, rank facts, cap cards and never expose names', () => {
  const d = day(5000, -5000)
  d.entries = Array.from({ length: 12 }, (_, i) => entry(5000, String(i)))
  d.cash = 155000
  const result = checks(d, undefined, 0)
  assert.equal(result[0].rule, 'duplicate')
  assert.equal(result[0].count, 12)
  assert.equal(result[0].id, undefined)
  assert.ok(!JSON.stringify(result).includes('Private'))
  d.upi = 5000
  d.receiptCheck = {
    pairs: 0,
    issues: [
      {
        amount: 5000,
        time: '12:30',
        reason: 'Receipt only',
        receipts: 1,
        upi: 0,
      },
    ],
  }
  const cards = checks(d, 110000, 0)
  assert.equal(cards[0].rule, 'opening')
  assert.equal(cards[1].rule, 'toUpi')
  assert.equal(cards[1].count, 12)
  assert.ok(cards.length <= 3)
  d.receiptCheck.issues[0].time = '12:31'
  assert.ok(!hints(d).includes('toUpi'))
  d.cash = 160000
  assert.deepEqual(hints(d, 999999), ['receipts'])
})
test('reverse tender requires a missing receipt and both opposing gaps', () => {
  const d = day(5000, 0)
  d.entries[0].channel = 'upi'
  assert.ok(!hints(d).includes('toCash'))
  d.receiptCheck = {
    pairs: 0,
    issues: [
      {
        amount: 5000,
        time: '12:00',
        reason: 'Ledger only',
        receipts: 0,
        upi: 1,
      },
    ],
  }
  assert.equal(hints(d)[0], 'toCash')
  d.upi = 5000
  assert.ok(!hints(d).includes('toCash'))
})
test('edits and deletions keep the original and reason after reopening', () => {
  const d = day(5000, 0)
  let b = updateDay(freshBook('Demo'), date, d)
  b = reopenDay(closeDay(b, date, ''), date, 'Review')
  b = updateDay(
    b,
    date,
    { ...b.days[date], entries: [entry(6000)] },
    undefined,
    'Read ticket',
  )
  assert.equal(hints(b.days[date])[0], 'changed')
  assert.equal(b.days[date].history?.[0].before?.amount, 5000)
  assert.equal(b.days[date].history?.[0].reason, 'Read ticket')
  b = updateDay(
    b,
    date,
    { ...b.days[date], entries: [] },
    undefined,
    'Cancelled',
  )
  assert.equal(b.days[date].history?.length, 2)
  assert.equal(b.reports[0].day.history, undefined)
  assert.equal(summarize(b.reports[0].day).cashDiff, 0)
})
