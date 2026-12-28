import test from 'node:test'
import assert from 'node:assert/strict'
import {
  demoBook,
  closeDay,
  reopenDay,
  summarize,
  updateDay,
} from '../src/ledger.ts'
import { compareForSave, parseCSV, sampleCSV } from '../src/receipts.ts'
const date = '2026-12-28'
const original = demoBook(date)
const day = { ...original.days[date], cash: 968000 }
const receipts = parseCSV(sampleCSV(date), date)
const clean = receipts.filter((p) => p.time !== '19:10')
const ambiguous = clean.flatMap((p) =>
  p.time === '19:42'
    ? [
        { time: '19:42', amount: 42500 },
        { time: '19:42', amount: 42500 },
      ]
    : [p],
)
const initial = compareForSave(day, ambiguous, false)
const checked = updateDay(original, date, initial.next, initial.comparison)

test('equal totals cannot bypass ambiguous or missing receipts', () => {
  const current = checked.days[date]
  const s = summarize(current)
  assert.equal(s.mismatch, false)
  assert.equal(s.issueCount, 2)
  assert.equal(s.requiresNote, true)
  assert.throws(() => closeDay(checked, date, '   '), /unverified/)
  const closed = closeDay(checked, date, 'Two identical amounts to investigate')
  assert.deepEqual(
    closed.reports[0].day.receiptCheck?.issues.map((i) => i.reason),
    ['Ledger only', 'Ambiguous'],
  )
  assert.equal(closed.reports[0].day.receiptCheck?.issues[1].receipts, 2)
})
test('edits, inserts, deletions and new UPI counts invalidate the comparison, never the report', () => {
  const closed = closeDay(checked, date, 'Look again')
  const active = reopenDay(closed, date, 'Review')
  const current = active.days[date]
  const entries = current.entries
  for (const change of [
    { upi: 0 },
    { entries: entries.slice(1) },
    { entries: [...entries, { ...entries[0], id: 'new' }] },
    {
      entries: entries.map((e, i) =>
        i === 0 ? { ...e, title: 'Changed' } : e,
      ),
    },
    {
      entries: entries.map((e, i) =>
        i === 1 ? { ...e, amount: e.amount + 1 } : e,
      ),
    },
  ]) {
    const next = updateDay(active, date, { ...current, ...change })
    assert.equal(next.days[date].receiptCheck, undefined)
    assert.equal(next.reports[0].day.receiptCheck?.issues.length, 2)
  }
  for (const change of [
    { opening: 30000 },
    { cash: 0 },
    { upi: current.upi },
  ]) {
    const next = updateDay(active, date, { ...current, ...change })
    assert.equal(next.days[date].receiptCheck?.issues.length, 2)
  }
})
test('a fresh clean comparison supersedes the old one even at the same total', () => {
  const result = compareForSave(checked.days[date], clean, false)
  const next = updateDay(checked, date, result.next, result.comparison)
  assert.deepEqual(next.days[date].receiptCheck, { pairs: 5, issues: [] })
  assert.doesNotThrow(() => closeDay(next, date, ''))
  const edited = updateDay(next, date, { ...next.days[date], upi: 1 })
  assert.equal(edited.days[date].receiptCheck, undefined)
})
test('saving only the count retains the issue, confirming a move checks the corrected entries', () => {
  const base = original.days[date]
  const preview = compareForSave(base, receipts, false)
  assert.equal(preview.comparison.issues.length, 1)
  assert.equal(preview.comparison.issues[0].reason, 'Receipt only')
  const after = compareForSave(base, receipts, true)
  assert.deepEqual(after.comparison, { pairs: 6, issues: [] })
  const closed = closeDay(
    updateDay(original, date, after.next, after.comparison),
    date,
    '',
  )
  assert.doesNotMatch(JSON.stringify(closed), /SAMPLE-/)
})
