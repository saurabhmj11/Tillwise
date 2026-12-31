import assert from 'node:assert/strict'
import test from 'node:test'
import { demoBook, summarize, closeDay, freshDay } from '../src/ledger.ts'
import {
  sampleCSV,
  parseCSV,
  inspectReceipts,
  confirmCorrection,
} from '../src/receipts.ts'

const date = '2026-12-28'
const book = demoBook(date)
const day = book.days[date]
const csv = sampleCSV(date)
const receipts = parseCSV(csv, date)
const milk = day.entries.find((e) => e.title === 'Milk & dairy')!

test('the sample explains both ₹200 differences without mutating the book', () => {
  const review = inspectReceipts(day, receipts)
  assert.equal(review.total, 1510000)
  assert.equal(review.pairs, 5)
  assert.equal(review.candidate?.id, milk.id)
  assert.equal(review.issues.length, 1)
  assert.equal(summarize({ ...day, upi: review.total }).variance, 0)
  const next = confirmCorrection(day, receipts)
  assert.equal(summarize(next).mismatch, false)
  assert.equal(summarize(next).sales, summarize(day).sales)
  assert.equal(day.upi, 1490000)
  assert.equal(milk.channel, 'cash')
  assert.equal(next.corrections?.length, 1)
  assert.ok(!JSON.stringify(next).includes('SAMPLE-'))
  assert.throws(() => confirmCorrection(next, receipts))
})
test('a count, matching cash, and a complete comparison are necessary', () => {
  for (const cash of [null, 0, day.cash! + 1]) {
    const changed = { ...day, cash }
    assert.equal(inspectReceipts(changed, receipts).candidate, undefined)
    assert.throws(() => confirmCorrection(changed, receipts))
  }
  const incomplete = receipts.filter((r) => r.time !== '19:42')
  assert.equal(inspectReceipts(day, incomplete).candidate, undefined)
  assert.equal(inspectReceipts(day, incomplete).issues.length, 2)
})
test('duplicate keys are ambiguous regardless of input order', () => {
  const ambiguous = {
    ...day,
    entries: [...day.entries, { ...milk, id: 'other' }],
    cash: day.cash! + milk.amount,
  }
  assert.equal(inspectReceipts(ambiguous, receipts).candidate, undefined)
  const repeated = [...receipts, receipts[0]].reverse()
  assert.equal(inspectReceipts(day, repeated).candidate, undefined)
  assert.ok(
    inspectReceipts(day, repeated).issues.some((i) => i.reason === 'Ambiguous'),
  )
})
test('reject the entire file on malformed or duplicate rows', () => {
  const header = 'date,time,amount,reference'
  const valid = date + ',11:12,0.01,ABC'
  for (const bad of [
    '',
    'junk',
    '2026-12-27,11:12,1,A',
    date + ',24:00,2,A',
    date + ',11:12,0,A',
    date + ',11:12,1.001,A',
    date + ',11:12,1,250,A',
    date + ',11:12,"1,25,000",A',
    date + ',11:12,4,',
    valid,
    date + ',11:12,2,abc',
  ]) {
    assert.throws(() =>
      parseCSV(header + '\n' + valid + '\n' + (bad || ',,,') + '\n', date),
    )
  }
  assert.throws(() => parseCSV(header, date))
  assert.throws(() => parseCSV('wrong\n' + valid, date))
  assert.deepEqual(
    parseCSV('\ufeff' + header + '\r\n' + valid + '\r\n', date),
    [{ time: '11:12', amount: 1 }],
  )
})
test('cash expenses use the opposite sign and khata cannot be moved', () => {
  const outflow = {
    ...freshDay(),
    opening: 50000,
    cash: 50000,
    entries: [{ ...milk, kind: 'Expense' as const }],
  }
  const payments = [{ time: milk.time, amount: -milk.amount }]
  assert.equal(inspectReceipts(outflow, payments).candidate?.id, milk.id)
  assert.equal(
    summarize(confirmCorrection(outflow, payments)).upi,
    -milk.amount,
  )
  const credit = {
    ...outflow,
    entries: [{ ...milk, kind: 'Credit sale' as const }],
  }
  assert.equal(inspectReceipts(credit, payments).candidate, undefined)
})
test('closed days reject even plausible corrections', () => {
  const closed = closeDay(book, date, 'Recount later')
  assert.throws(() => confirmCorrection(closed.days[date], receipts))
})

test('1,024 small books agree with an independent remove-and-recount check', () => {
  // Two distinct amounts. Each can occur zero to three times in each payment list.
  for (let n = 0; n < 1024; n++) {
    const repeat = (start: number) => Array.from({ length: (n >> start) & 3 })
    const entries = [
      ...repeat(0).map(() => 100),
      ...repeat(2).map(() => 200),
    ].map((amount, i) => ({
      ...milk,
      id: String(i),
      amount,
      channel: 'upi' as const,
    }))
    const payments = [
      ...repeat(4).map(() => 100),
      ...repeat(6).map(() => 200),
    ].map((amount) => ({ amount, time: milk.time }))
    const sale = { ...milk, id: 'cash', amount: n & 256 ? 100 : 200 }
    const trial = {
      ...freshDay(),
      cash: n & 512 ? 1 : 0,
      entries: [...entries, sale],
    }
    const remaining = payments.map((p) => p.amount)
    const unique = new Set(remaining).size === remaining.length
    const covered = entries.every((e) => {
      const ix = remaining.indexOf(e.amount)
      if (ix < 0) return false
      remaining.splice(ix, 1)
      return true
    })
    const expected =
      unique &&
      covered &&
      remaining.length === 1 &&
      remaining[0] === sale.amount &&
      trial.cash === 0
    assert.equal(
      !!inspectReceipts(trial, payments).candidate,
      expected,
      'case ' + n,
    )
  }
})
