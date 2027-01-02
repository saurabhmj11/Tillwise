import { test } from 'node:test'
import assert from 'node:assert/strict'
import { freshBook, freshDay } from '../src/ledger.ts'
import { postStock } from '../src/stock.ts'
import { balance } from '../src/inventory.ts'
import { opening, stockCSV, header } from '../src/monthStock.ts'

const start = '2026-12-01'
const csv = header + '\n"Rice, white",kg,10.25,65.50\nSoap,pc,7,35'
test('monthly stock includes purchases, credit and count corrections once, and uses actual line rates', () => {
  const b = opening(freshBook('Test'), csv, start)
  const [rice] = b.products!
  let book = postStock(
    b,
    start,
    [{ ...rice, qty: 1250 }],
    'Credit sale',
    'cash',
    'A',
  )
  book = postStock(
    book,
    start,
    [{ ...rice, price: 4100, qty: 2000 }],
    'Expense',
    'upi',
    '',
  )
  book.adjustments = [
    { id: rice.id, delta: -500, at: '2026-12-02T12:00:00', reason: 'damage' },
  ]
  book = postStock(
    book,
    '2027-01-02',
    [{ ...rice, qty: 1000 }],
    'Sale',
    'cash',
    '',
  )
  assert.match(
    stockCSV(book, '2026-12'),
    /"Rice, white",kg,65.50,10.25,2,1.25,81.88,-0.5,10.5/,
  )
  assert.match(stockCSV(book, '2027-01'), /kg,65.50,10.5,0,1,65.50,0,9.5/)
  assert.throws(() => opening(book, csv, start))
  assert.equal(balance(book)[0].left, 9500)
})
test('opening preview rejects duplicates, invalid rows and locked dates atomically', () => {
  const b = freshBook('Test')
  for (const row of [
    'soap,pc,1,1',
    'Tea,pc,1.2,10',
    'Tea,kg,-1,10',
    'Tea,kg,1,0',
    'Tea,kg,1,1,000',
    '=1+1,kg,1,1',
  ])
    assert.throws(() => opening(b, csv + '\n' + row, start))
  assert.deepEqual(b, freshBook('Test'))
  b.days[start] = { ...freshDay(), locked: true }
  assert.throws(() => opening(b, csv, start))
})
test('next opening reconciles existing stock without rewriting last month or duplicating quantities', () => {
  const b = opening(freshBook('Test'), csv, start)
  const next = opening(b, header + '\nSoap,pc,5,39', '2027-01-01')
  assert.equal(next.products!.length, 2)
  assert.equal(balance(next)[1].left, 5000)
  assert.match(stockCSV(next, '2026-12'), /Soap,pc,35.00,7,0,0,0.00,0,7/)
  assert.match(stockCSV(next, '2027-01'), /Soap,pc,39.00,5,0,0,0.00,0,5/)
  assert.throws(() => opening(next, header + '\nSoap,pc,5,39', '2027-01-01'))
})
