import { test } from 'node:test'
import assert from 'node:assert/strict'
import { freshBook, summarize, closeDay, updateDay } from '../src/ledger.ts'
import { balance, trading } from '../src/inventory.ts'
import { stockCSV } from '../src/monthStock.ts'
import { inspectReceipts } from '../src/receipts.ts'
import {
  invoice,
  paySupplier,
  refund,
  dues,
  interpret,
  suggest,
  insights,
  post,
} from '../src/counter.ts'
const date = '2027-01-03'
function purchase() {
  return invoice(
    freshBook('Demo'),
    date,
    'ABC',
    'Tea pack 10 15 21\nSalt kg 5 12.50 18.50',
    'credit',
    'B1',
  )
}
test('unpaid stock has no cash or receipt impact and settlements cannot exceed dues', () => {
  const b = purchase(),
    d = b.days[date]
  assert.equal(dues(b)[0].left, 21250)
  assert.equal(summarize(d).cash, 0)
  assert.equal(inspectReceipts(d, []).issues.length, 0)
  const paid = paySupplier(b, date, d.entries[0].id, 10000, 'upi')
  assert.equal(dues(paid)[0].left, 11250)
  assert.equal(summarize(paid.days[date]).upi, -10000)
  assert.throws(() => paySupplier(paid, date, d.entries[0].id, 11251, 'cash'))
  assert.throws(() => invoice(b, date, 'abc', 'Tea pack 1 11 22', 'cash', 'B1'))
  assert.throws(() =>
    invoice(b, date, 'abc', 'Tea pack 1 11 22\n???', 'cash', 'B2'),
  )
})
test('speech drafts, repeat item suggestions and returns respect stock, rates and locked days', () => {
  const b = purchase()
  const sale = interpret(b, 'दो Tea और 1 Salt cash')
  assert.equal(sale.amount, 6050)
  assert.equal(balance(b)[0].left, 10000)
  const sold = post(b, date, sale)
  assert.equal(balance(sold)[0].left, 8000)
  assert.equal(suggest(sold, 4200)[0].lines![0].qty, 2000)
  const d = sold.days[date]
  const locked = closeDay(
    updateDay(sold, date, { ...d, cash: 6050, upi: 0 }),
    date,
    '',
  )
  assert.throws(() => refund(locked, date, sale.id, true))
  const next = refund(locked, '2027-01-04', sale.id, true)
  assert.equal(balance(next)[0].left, 10000)
  assert.equal(summarize(next.days['2027-01-04']).cash, -6050)
  assert.equal(trading(next, '2027-01').sales, 0)
  assert.equal(trading(next, '2027-01').gross, 0)
  assert.equal(next.reports[0].day.cash, 6050)
  assert.throws(() => refund(next, '2027-01-04', sale.id, true))
  assert.match(stockCSV(next, '2027-01'), /Tea,pack,21.00,0,10,0,0.00,0,10/)
})
test('unclear instructions and out of stock cannot post; low coverage is explicit', () => {
  const b = purchase()
  assert.throws(() => interpret(b, 'pay someone 500'))
  assert.throws(() => post(b, date, interpret(b, '11 tea cash')))
  assert.equal(interpret(b, 'रवि को 500 उधार').account, 'रवि')
  assert.equal(interpret(b, 'रवि ने 200 रुपये वापस दिए').kind, 'Collection')
  assert.equal(interpret(b, '150 खर्च').kind, 'Expense')
  assert.equal(insights(b, date)[0].days, null)
})

import { protect, unpack } from '../src/vault.ts'
test('protected files need the matching password and still accept plain legacy exports', async () => {
  const plain = JSON.stringify({ format: 'tillwise-shop-1', shop: purchase() })
  const sealed = await protect(plain, 'long test secret')
  assert.ok(!sealed.includes('Tea'))
  assert.deepEqual(await unpack(sealed, 'long test secret'), JSON.parse(plain))
  await assert.rejects(unpack(sealed, 'wrong test secret'))
  assert.deepEqual(await unpack(plain, ''), JSON.parse(plain))
})

import { photoRows } from '../src/counter.ts'
test('bill drafts retain uncertain text and use the stored selling price only for a known product', () => {
  assert.equal(
    photoRows(purchase(), 'Tea PACKS 2 ₹16\nUnknown kg 5 30\nCheck this'),
    'Tea pack 2 16 21.00\nUnknown kg 5 30\nCheck this',
  )
})
test('forecasts use actual selling days, flag expiry and a rising unit cost', () => {
  let b = purchase()
  for (const date of ['2027-01-03', '2027-01-04', '2027-01-05'])
    b = post(b, date, interpret(b, '3 Tea cash'))
  b = invoice(b, '2027-01-06', 'ABC', 'Tea pack 1 17 21', 'cash', 'B2')
  const item = insights(
    {
      ...b,
      products: b.products!.map((p) => ({ ...p, expiry: '2027-01-08' })),
    },
    '2027-01-06',
  )[0]
  assert.equal(item.order, 7000)
  assert.equal(item.expiring, true)
  assert.equal(item.increase, 200)
})
