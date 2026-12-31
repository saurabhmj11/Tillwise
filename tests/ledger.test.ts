import test from 'node:test'
import assert from 'node:assert/strict'
import { money } from '../src/money.ts'
import {
  paise,
  summarize,
  dateKey,
  shift,
  freshDay,
  freshBook,
  updateDay,
  closeDay,
  reopenDay,
  demoBook,
} from '../src/ledger.ts'
import type { Day, Entry } from '../src/ledger.ts'

const date = '2026-03-01'
const row = (
  kind: Entry['kind'],
  amount: number,
  channel: Entry['channel'] = 'cash',
): Entry => ({
  kind,
  amount: amount * 100,
  channel,
  id: String(amount),
  time: '11:00',
  title: 'Test',
})
const day: Day = {
  ...freshDay(),
  opening: 50000,
  cash: 71000,
  upi: 32000,
  entries: [
    row('Sale', 200),
    row('Sale', 300, 'upi'),
    row('Credit sale', 100),
    row('Collection', 50),
    row('Expense', 20),
  ],
}
const book = updateDay(freshBook('Test'), date, day)

test('money prints two digits for paise, whole rupees and Indian grouping', () => {
  assert.equal(money(50050), '₹500.50')
  assert.equal(money(50000), '₹500')
  assert.equal(money(0), '₹0')
  assert.equal(money(1), '₹0.01')
  assert.equal(money(-10), '−₹0.10')
  assert.equal(money(12345670), '₹1,23,456.70')
  assert.equal(money(-12345600), '−₹1,23,456')
})

test('decimal amounts are exact and invalid input is rejected', () => {
  assert.equal(paise('0.1') + paise('0.20'), 30)
  for (const value of ['', '1e4', '1.234', '-0.1', 'NaN', '123456789'])
    assert.throws(() => paise(value))
})
test('accept Indian and western digit grouping in rupee amounts', () => {
  assert.equal(paise('1,250'), 125000)
  assert.equal(paise('1,25,000'), 12500000)
  assert.equal(paise('125,000'), 12500000)
  assert.equal(paise(' 9,99,99,999.99 '), 9999999999)
  assert.equal(paise('99,999,999.5'), 9999999950)
})
test('reject misplaced commas and amounts above the eight-digit limit', () => {
  for (const value of ['1,2,5', '12,50', '123,45,678', '1.2,5', '100,000,000'])
    assert.throws(() => paise(value))
})
test('cash and UPI reconcile independently even with no net variance', () => {
  const s = summarize(day)
  assert.equal(s.sales + s.credit, 60000)
  assert.equal(s.cash, 73000)
  assert.equal(s.upi, 30000)
  assert.equal(s.variance, 0)
  assert.equal(s.mismatch, true)
  assert.throws(() => closeDay(book, date, ' '), /Explain/)
})
test('zero is distinct from missing counts', () => {
  assert.throws(() => closeDay(freshBook('Test'), date, ''), /Count/)
  const zero = updateDay(book, date, { ...freshDay(), cash: 0, upi: 0 })
  assert.ok(closeDay(zero, date, '').days[date].locked)
})
test('reopening retains the previous report and reason', () => {
  const closed = closeDay(book, date, 'Wrong mode')
  assert.throws(() => updateDay(closed, date, freshDay()))
  assert.throws(() => closeDay(closed, date, 'again'))
  assert.throws(() => reopenDay(closed, date, ''))
  const reopened = reopenDay(closed, date, 'Correct count')
  const second = closeDay(
    updateDay(reopened, date, { ...day, cash: 73000, upi: 30000 }),
    date,
    '',
  )
  assert.equal(second.reports.length, 2)
  assert.equal(second.reports[1].day.cash, 71000)
  assert.equal(second.reports[1].reopened, 'Correct count')
  assert.equal(second.reports[0].day.cash, 73000)
})
test('net UPI may be negative after expenses', () => {
  const s = summarize({
    ...freshDay(),
    entries: [row('Expense', 56, 'upi'), row('Collection', 5, 'upi')],
    upi: -5100,
  })
  assert.equal(s.upi, -5100)
  assert.equal(s.upiDiff, 0)
})
test('date keys are local and month boundaries work', () => {
  assert.equal(dateKey(new Date(2026, 2, 1, 0, 1)), date)
  assert.equal(shift(date, -1), '2026-02-28')
  assert.equal(shift('2024-02-28', 1), '2024-02-29')
})
test('demo has one actionable shortage', () => {
  const demo = demoBook(date)
  assert.equal(summarize(demo.days[date]).cashDiff, -20000)
  assert.equal(summarize(demo.days[date]).upiDiff, 0)
  assert.equal(summarize(demo.reports[0].day).mismatch, false)
})

test('renaming a shop cannot relabel a historical close', () => {
  const closed = closeDay(book, date, 'Recheck cash')
  const renamed = { ...closed, name: 'New name' }
  assert.equal(renamed.reports[0].shop, 'Test')
})
