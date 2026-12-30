import { test } from 'node:test'
import assert from 'node:assert/strict'
import { freshBook, freshDay, updateDay, summarize } from '../src/ledger.ts'
import { accounts } from '../src/khata.ts'
const credit = {
  id: '1',
  kind: 'Credit sale' as const,
  account: 'Blue',
  title: 'Tea',
  time: '10:30',
  amount: 10000,
  channel: 'cash' as const,
}
const payment = {
  ...credit,
  id: '2',
  kind: 'Collection' as const,
  amount: 2500,
  channel: 'upi' as const,
}
const add = (b, d, ...entries) => updateDay(b, d, { ...freshDay(), entries })
test('khata uses explicit labels, separates customers and supports partial UPI collections', () => {
  const b = add(
    freshBook('Test'),
    '2026-12-28',
    credit,
    { ...credit, id: '3', account: 'Orange' },
    { ...credit, id: '4', account: undefined },
  )
  const paid = add(b, '2026-12-29', { ...payment, account: 'blue' })
  assert.deepEqual(
    accounts(paid).map((a) => a.due),
    [7500, 10000],
  )
  assert.equal(summarize(paid.days['2026-12-29']).upi, 2500)
  assert.equal(summarize(paid.days['2026-12-28']).cash, 0)
  assert.throws(() => add(paid, '2026-12-28'))
  assert.throws(() => add(b, '2026-12-27', payment))
  assert.throws(() => add(b, '2026-12-29', { ...payment, amount: 10001 }))
})
