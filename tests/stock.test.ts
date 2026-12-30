import { test } from 'node:test'
import assert from 'node:assert/strict'
import { freshBook, freshDay, summarize, updateDay } from '../src/ledger.ts'
import { balance, quantity, lineTotal, postStock } from '../src/stock.ts'
import { trading } from '../src/inventory.ts'
const rice = {
  id: 'rice',
  name: 'Rice',
  unit: 'kg' as const,
  price: 6550,
  opening: 2500,
  low: 1000,
}
const book = { ...freshBook('Test'), products: [rice] }
const date = '2026-12-29'
const line = { ...rice, qty: 1250 }
test('month totals separate uncosted revenue, credit and supplier spend', () => {
  const buy = postStock(
    book,
    date,
    [{ ...line, price: 4000 }],
    'Expense',
    'cash',
    'Depot',
  )
  const sold = postStock(
    buy,
    date,
    [{ ...line, unitCost: 4000 }],
    'Sale',
    'cash',
    '',
  )
  const mixed = postStock(sold, date, [line], 'Credit sale', 'cash', 'Blue')
  const summary = trading(mixed, '2026-12')
  assert.equal(summary.sales, 16376)
  assert.equal(summary.covered, 8188)
  assert.equal(summary.gross, 3188)
  assert.equal(summary.purchases, 5000)
  assert.equal(summary.orders[0].supplier, 'Depot')
  assert.equal(trading(mixed, '2027-01').sales, 0)
})
test('product codes preserve zeros, reject typos and block duplicate UPC/EAN aliases', () => {
  const coded = { ...rice, barcode: '036000291452' }
  assert.equal(
    balance({ ...book, products: [coded] })[0].barcode,
    coded.barcode,
  )
  for (const barcode of [
    '036000291453',
    '12',
    '9780306406158',
    'tea',
    12345678,
  ]) {
    assert.throws(() => balance({ ...book, products: [{ ...rice, barcode }] }))
  }
  assert.throws(() =>
    balance({
      ...book,
      products: [coded, { ...rice, id: 'second', barcode: '0036000291452' }],
    }),
  )
})
test('weighed sales round each line to paise, packaged items are whole', () => {
  assert.equal(quantity('1.250', 'kg'), 1250)
  assert.equal(lineTotal(line), 8188)
  for (const bad of ['-1', '1.2', '3e2', ''])
    assert.throws(() => quantity(bad, 'pc'))
  assert.throws(() => quantity('0.0001', 'kg'))
})
test('stock, receipts and cash move together and undo together', () => {
  const checked = updateDay(book, date, freshDay(), { pairs: 1, issues: [] })
  const sale = postStock(checked, date, [line], 'Sale', 'upi', '')
  assert.equal(balance(sale)[0].left, 1250)
  assert.equal(summarize(sale.days[date]).upi, 8188)
  assert.equal(sale.days[date].receiptCheck, undefined)
  const credit = postStock(sale, date, [line], 'Credit sale', 'cash', 'A')
  assert.equal(balance(credit)[0].left, 0)
  assert.equal(summarize(credit.days[date]).cash, 0)
  assert.throws(() => postStock(credit, date, [line], 'Sale', 'cash', ''))
  const undo = updateDay(credit, date, { ...credit.days[date], entries: [] })
  assert.equal(balance(undo)[0].left, 2500)
})
test('restock is an expense and cannot be deleted after stock is used', () => {
  const buy = postStock(
    book,
    date,
    [{ ...line, price: 4000 }],
    'Expense',
    'cash',
    '',
  )
  assert.equal(summarize(buy.days[date]).cash, -5000)
  const sold = postStock(
    buy,
    date,
    [{ ...line, qty: 3000 }],
    'Sale',
    'cash',
    '',
  )
  assert.throws(() =>
    updateDay(sold, date, {
      ...sold.days[date],
      entries: sold.days[date].entries.filter((e) => e.kind !== 'Expense'),
    }),
  )
  assert.throws(() => postStock(book, date, [line, line], 'Sale', 'cash', ''))
  assert.throws(() =>
    postStock(
      { ...book, days: { [date]: { ...freshDay(), locked: true } } },
      date,
      [line],
      'Sale',
      'upi',
      '',
    ),
  )
})
