import assert from 'node:assert/strict'
import test from 'node:test'
import { closeDay, demoBook, reopenDay, updateDay } from '../src/ledger.ts'
import { confirmCorrection, parseCSV, sampleCSV } from '../src/receipts.ts'
const date = '2026-12-28'
const book = demoBook(date)
const corrected = confirmCorrection(
  book.days[date],
  parseCSV(sampleCSV(date), date),
)
const saved = closeDay(updateDay(book, date, corrected), date, '')
const reopened = reopenDay(saved, date, 'Verify the bill')
const original = structuredClone(reopened.reports)
const milk = corrected.entries.find((e) => e.title === 'Milk & dairy')!

for (const action of ['edit', 'delete']) {
  test(
    action +
      ' invalidates the current receipt correction without changing the earlier report',
    () => {
      const entries =
        action === 'edit'
          ? corrected.entries.map((e) =>
              e.id === milk.id ? { ...e, title: 'Other goods' } : e,
            )
          : corrected.entries.filter((e) => e.id !== milk.id)
      const updated = updateDay(reopened, date, {
        ...reopened.days[date],
        entries,
      })
      assert.equal(updated.days[date].corrections?.length ?? 0, 0)
      const next = closeDay(updated, date, 'Revised')
      assert.equal(next.reports[0].day.corrections?.length ?? 0, 0)
      assert.deepEqual(next.reports.slice(1), original)
    },
  )
}
test('editing an unrelated entry preserves the matching correction', () => {
  const entries = corrected.entries.map((e) =>
    e.id !== milk.id ? { ...e, title: 'Changed' } : e,
  )
  const updated = updateDay(reopened, date, { ...reopened.days[date], entries })
  assert.deepEqual(updated.days[date].corrections, corrected.corrections)
})

test('an identical replacement cannot inherit the correction, including v1.1 records', () => {
  const { title, time, amount, checkedAt } = corrected.corrections![0]
  for (const corrections of [
    corrected.corrections,
    [{ title, time, amount, checkedAt }],
  ]) {
    const day = { ...reopened.days[date], corrections }
    const current = { ...reopened, days: { ...reopened.days, [date]: day } }
    const entries = day.entries.map((e) =>
      e.id === milk.id ? { ...e, id: 'replacement' } : e,
    )
    assert.equal(
      updateDay(current, date, { ...day, entries }).days[date].corrections
        ?.length,
      0,
    )
  }
})
test('changing kind, amount, time, or channel invalidates a correction', () => {
  for (const change of [
    { kind: 'Collection' as const },
    { amount: 100 },
    { time: '10:00' },
    { channel: 'cash' as const },
  ]) {
    const entries = corrected.entries.map((e) =>
      e.id === milk.id ? { ...e, ...change } : e,
    )
    assert.equal(
      updateDay(reopened, date, { ...reopened.days[date], entries }).days[date]
        .corrections?.length,
      0,
    )
  }
})
