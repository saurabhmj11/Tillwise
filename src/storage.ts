import { validOperations } from './operations'
import { validPayment } from './payments'
import { validAccount, validAccounts } from './khata'
import { validStock } from './inventory'
import { dateKey, demoBook, freshBook } from './ledger'
import type { Book } from './ledger'

export const storageKey = 'tillwise-1'
export type State = { active: 'demo' | 'personal'; demo: Book; personal: Book }

export function freshState(): State {
  return {
    active: 'demo',
    demo: demoBook(dateKey()),
    personal: freshBook('My shop'),
  }
}

const record = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const integer = (v: unknown): v is number => Number.isSafeInteger(v)
const nonnegative = (v: unknown) => integer(v) && v >= 0
const text = (v: unknown) => typeof v === 'string'
const time = (v: unknown) => text(v) && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)
const date = (v: unknown) =>
  text(v) &&
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  dateKey(new Date(v + 'T12:00')) === v
const timestamp = (v: unknown) => text(v) && Number.isFinite(Date.parse(v))
const kind = (v: unknown) =>
  v === 'Cash in' ||
  v === 'Cash out' ||
  v === 'Sale' ||
  v === 'Credit sale' ||
  v === 'Collection' ||
  v === 'Expense'

function entry(v: unknown) {
  return (
    record(v) &&
    text(v.id) &&
    time(v.time) &&
    text(v.title) &&
    kind(v.kind) &&
    (v.channel === 'cash' || v.channel === 'upi') &&
    integer(v.amount) &&
    v.amount > 0 &&
    validPayment(v as import('./ledger').Entry) &&
    validAccount(v as import('./ledger').Entry)
  )
}

function correction(v: unknown) {
  // 1.1.0 corrections predate the entry ID and kind fields.
  return (
    record(v) &&
    text(v.title) &&
    time(v.time) &&
    integer(v.amount) &&
    timestamp(v.checkedAt) &&
    (v.entryId === undefined || text(v.entryId)) &&
    (v.kind === undefined || kind(v.kind))
  )
}

function issue(v: unknown) {
  return (
    record(v) &&
    time(v.time) &&
    integer(v.amount) &&
    nonnegative(v.receipts) &&
    nonnegative(v.upi) &&
    (v.reason === 'Ambiguous' ||
      v.reason === 'Receipt only' ||
      v.reason === 'Ledger only')
  )
}

function day(v: unknown) {
  if (!record(v)) return false
  const check = v.receiptCheck
  return (
    (v.history === undefined ||
      (Array.isArray(v.history) &&
        v.history.every(
          (h) =>
            record(h) &&
            timestamp(h.at) &&
            text(h.reason) &&
            (h.after === undefined || entry(h.after)) &&
            (h.opening === undefined
              ? entry(h.before)
              : Array.isArray(h.opening) &&
                h.opening.length === 2 &&
                h.opening.every(nonnegative)),
        ))) &&
    validOperations(v as import('./ledger').Day) &&
    nonnegative(v.opening) &&
    (v.cash === null || nonnegative(v.cash)) &&
    (v.upi === null || integer(v.upi)) &&
    typeof v.locked === 'boolean' &&
    Array.isArray(v.entries) &&
    v.entries.every(entry) &&
    (v.corrections === undefined ||
      (Array.isArray(v.corrections) && v.corrections.every(correction))) &&
    (check === undefined ||
      (record(check) &&
        nonnegative(check.pairs) &&
        Array.isArray(check.issues) &&
        check.issues.every(issue)))
  )
}

function report(v: unknown) {
  return (
    record(v) &&
    text(v.shop) &&
    date(v.date) &&
    timestamp(v.closedAt) &&
    text(v.note) &&
    (v.reopened === undefined || text(v.reopened)) &&
    day(v.day)
  )
}

export function book(v: unknown): v is Book {
  return (
    record(v) &&
    text(v.name) &&
    (v.reminders === undefined ||
      (Array.isArray(v.reminders) &&
        v.reminders.every(
          (r) =>
            record(r) &&
            date(r.date) &&
            time(r.time) &&
            integer(r.amount) &&
            r.amount > 0 &&
            text(r.id) &&
            /^[a-f0-9-]{36}$/.test(r.id),
        ))) &&
    (v.favourites === undefined ||
      (Array.isArray(v.favourites) && v.favourites.every(text))) &&
    (v.quietBelow === undefined || nonnegative(v.quietBelow)) &&
    (v.alertReads === undefined ||
      (record(v.alertReads) &&
        Object.entries(v.alertReads).every(
          ([key, status]) =>
            date(key) &&
            (status === 'open' || status === 'overdue' || status === 'closed'),
        ))) &&
    record(v.days) &&
    Object.entries(v.days).every(
      ([key, value]) =>
        date(key) &&
        day(value) &&
        (value as import('./ledger').Day).entries.every(
          (e) => !e.dueOn || e.dueOn >= key,
        ),
    ) &&
    Array.isArray(v.reports) &&
    v.reports.every(report) &&
    validStock(v as Book) &&
    validAccounts(v as Book)
  )
}

function validState(v: unknown): v is State {
  return (
    record(v) &&
    (v.active === 'personal' || v.active === 'demo') &&
    book(v.demo) &&
    book(v.personal)
  )
}

// Only a missing key means a new installation. Preserve unreadable text verbatim.
export function load() {
  let raw: string | null
  try {
    raw = localStorage.getItem(storageKey)
  } catch {
    return { raw: undefined, state: null }
  }
  if (raw === null) return { raw, state: freshState() }
  try {
    const state: unknown = JSON.parse(raw)
    if (validState(state)) return { raw, state }
  } catch {
    // Invalid JSON follows the same recovery path as an invalid book.
  }
  return { raw, state: null }
}
