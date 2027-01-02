import { creditNote } from '../src/counter.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { freshBook, freshDay, summarize, updateDay } from '../src/ledger.ts'
import { postStock } from '../src/stock.ts'
import { inspectReceipts } from '../src/receipts.ts'
import { accounts } from '../src/khata.ts'
import { balance, trading } from '../src/inventory.ts'
import { refund, interpret, post, insights } from '../src/counter.ts'
import { merchantCSV } from '../src/receipts.ts'
import { reconcile, accountantCSV } from '../src/operations.ts'
import { ageing } from '../src/khata.ts'
import { closeDay } from '../src/ledger.ts'
const date = '2027-01-01'
test('completed export normalizes once and rejects duplicate references, pending rows and other dates', () => {
  const file =
    'time,date,status,reference,type,amount\n10:23:48,' +
    date +
    ',SUCCESS,DEMO-1,CREDIT,100\n11:30,' +
    date +
    ',COMPLETED,DEMO-2,REFUND,2.80'
  assert.deepEqual(merchantCSV(file, date), [
    { time: '10:23', amount: 10000 },
    { time: '11:30', amount: -280 },
  ])
  for (const s of [
    file.replace('SUCCESS', 'pending'),
    file.replace('DEMO-2', 'demo-1'),
    file.replace(date, '2027-01-02'),
    file.replace('CREDIT', 'TRANSFER'),
  ])
    assert.throws(() => merchantCSV(s, date))
})
test('settlement and handover stay independent of counts, block unexplained closing and preserve reports', () => {
  const settlement = { gross: 20000, refunds: 0, fees: 100, received: 19900 }
  let book = post(b, date, interpret(b, '200 upi'))
  const day = { ...book.days[date], cash: 0, upi: 20000, settlement }
  assert.equal(reconcile(day, settlement).bankGap, 0)
  const h = {
    at: new Date().toISOString(),
    cash: 0,
    expected: 0,
    label: 'shift 1',
  }
  book = updateDay(book, date, { ...day, handovers: [h] })
  assert.throws(() => closeDay(book, date, 'reason'))
  const reviewed = { ...h, review: { cash: 100, at: h.at } }
  book = updateDay(book, date, { ...day, handovers: [reviewed] })
  assert.throws(() => closeDay(book, date, ''))
  assert.equal(
    closeDay(book, date, 'checked').reports[0].day.settlement?.fees,
    100,
  )
  assert.equal(
    post(book, date, interpret(b, '10 upi')).days[date].settlement,
    undefined,
  )
  assert.throws(() =>
    closeDay(
      updateDay(book, date, {
        ...day,
        settlement: { ...settlement, received: 1 },
      }),
      date,
      '',
    ),
  )
})
test('ageing allocates repayments and accountant export omits customer labels', () => {
  const sale = postStock(
    b,
    date,
    lines,
    'Credit sale',
    'cash',
    'Fiction',
    undefined,
    '2027-01-05',
  )
  const paid = post(sale, date, interpret(sale, 'Fiction 40 paid'))
  assert.equal(ageing(accounts(paid)[0], '2027-02-10').older, 21000)
  const csv = accountantCSV(paid, '2027-01')
  assert.doesNotMatch(csv, /Fiction/)
  assert.match(csv, /Collection,40.00,40.00,0.00,-40.00/)
})
const p = {
  name: 'Tea',
  id: 't',
  opening: 10000,
  unit: 'pack' as const,
  price: 5000,
  low: 4000,
}
const b = { ...freshBook('Test'), products: [p] }
const lines = [{ ...p, qty: 5000 }]
test('amount-only credit notes cap the original amount even with other bills and never move the drawer', () => {
  const original = interpret(b, 'Test 300 credit')
  const book = post(
    post(b, date, original),
    date,
    interpret(b, 'Test 600 credit'),
  )
  const noted = creditNote(book, date, original, 20000)
  assert.equal(accounts(noted)[0].due, 70000)
  assert.equal(summarize(noted.days[date]).cash, 0)
  assert.throws(() => creditNote(noted, date, original, 10001))
  assert.throws(() =>
    updateDay(noted, date, {
      ...noted.days[date],
      entries: noted.days[date].entries.filter((e) => e.id !== original.id),
    }),
  )
})
test('unrecounted opening or stale count suppresses stock advice until counted', () => {
  let book = b
  for (const d of ['2027-01-01', '2027-01-02', '2027-01-03'])
    book = post(book, d, interpret(book, '3 tea cash'))
  for (const countedOn of [undefined, '2026-12-15']) {
    const item = insights(
      { ...book, products: [{ ...p, countedOn }] },
      '2027-01-03',
    )[0]
    assert.equal(item.coverage, 100)
    assert.equal(item.order, 0)
  }
  assert.equal(
    insights(
      { ...book, products: [{ ...p, countedOn: '2027-01-02' }] },
      '2027-01-03',
    )[0].order,
    8000,
  )
})
test('one basket, two payments, one receipt and one stock deduction', () => {
  const sold = postStock(b, date, lines, 'Sale', 'cash', '', 10000)
  const day = sold.days[date]
  assert.equal(summarize(day).cash, 15000)
  assert.equal(summarize(day).upi, 10000)
  assert.equal(summarize(day).sales, 25000)
  assert.equal(
    inspectReceipts(day, [{ time: day.entries[0].time, amount: 10000 }]).pairs,
    1,
  )
  assert.equal(balance(sold)[0].left, 5000)
  for (const n of [0, -1, 25000, 1.5])
    assert.throws(() => postStock(b, date, lines, 'Sale', 'cash', '', n))
  const partial = refund(sold, date, day.entries[0].id, true, { t: 4000 })
  assert.equal(summarize(partial.days[date]).cash, 0)
  assert.equal(summarize(partial.days[date]).upi, 5000)
  assert.equal(balance(partial)[0].left, 9000)
  assert.throws(() =>
    refund(partial, date, day.entries[0].id, true, { t: 2000 }),
  )
  const final = refund(partial, date, day.entries[0].id, false)
  assert.equal(summarize(final.days[date]).upi, 0)
  assert.equal(balance(final)[0].left, 9000)
  assert.equal(trading(final, '2027-01').sales, 0)
})
test('credit returns reduce dues without taking money from the drawer', () => {
  const sale = postStock(
    b,
    date,
    lines,
    'Credit sale',
    'cash',
    'S',
    undefined,
    '2027-01-08',
  )
  const e = sale.days[date].entries[0]
  assert.equal(e.dueOn, '2027-01-08')
  const r = refund(sale, date, e.id, true, { t: 2000 })
  assert.equal(accounts(r)[0].due, 15000)
  assert.equal(summarize(r.days[date]).credit, 15000)
  assert.equal(summarize(r.days[date]).cash, 0)
  assert.equal(balance(r)[0].left, 7000)
  assert.throws(() =>
    refund(post(r, date, interpret(r, 'S 50 paid')), date, e.id, true),
  )
})
test('drawer movements never inflate sales, expenses or receipt matches', () => {
  const e = { ...interpret(b, '100 cash'), kind: 'Cash in' as const }
  const d = {
    ...freshDay(),
    entries: [e, { ...e, id: '2', kind: 'Cash out' as const, amount: 4000 }],
  }
  const s = summarize(updateDay(b, date, d).days[date])
  assert.equal(s.cash, 6000)
  assert.equal(s.sales + s.expenses, 0)
  assert.equal(inspectReceipts(d, []).issues.length, 0)
})
test('alias works locally and missing item data suppresses orders', () => {
  const local = { ...b, products: [{ ...p, alias: 'chai' }] }
  assert.equal(interpret(local, '2 chai cash').amount, 10000)
  let book = post(local, date, interpret(local, '8 tea cash'))
  for (const d of ['2027-01-02', '2027-01-03'])
    book = post(book, d, interpret(book, '50 cash'))
  const item = insights(book, '2027-01-03')[0]
  assert.equal(item.coverage, 33)
  assert.equal(item.order, 0)
  assert.equal(item.days, null)
})
