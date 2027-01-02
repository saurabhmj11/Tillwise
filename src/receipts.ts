import { amounts, movement } from './payments.ts'
import { paise, summarize } from './ledger.ts'
import type { Day, Entry, ReceiptCheck, ReceiptIssue } from './ledger.ts'

export type Payment = { time: string; amount: number }
export const header = 'date,time,amount,reference'
export const maxBytes = 512 * 1024
export function sampleCSV(date: string) {
  const rows = [
    '19:42,850',
    '19:10,200',
    '17:45,2150',
    '14:35,1750',
    '13:30,4150',
    '10:30,6000',
  ]
  return [
    header,
    ...rows.map((r, i) => date + ',' + r + ',SAMPLE-' + (i + 1)),
  ].join('\n')
}

// This deliberately accepts a narrow template, not arbitrary bank exports.
export function parseCSV(text: string, date: string): Payment[] {
  const lines = text.trim().split(/\r?\n/)
  if (lines.shift()?.trim().toLowerCase() !== header)
    throw Error('Use the exact four-column header from the template.')
  if (!lines.length || lines.length > 5000)
    throw Error('Provide 1 to 5,000 payments for one day.')
  const refs = new Set<string>()
  return lines.map((line, i) => {
    const fields = line.split(',').map((f) => f.trim())
    const [key, time, value, ref] = fields
    const prefix = 'Row ' + (i + 2) + ' · '
    if (fields.length !== 4) throw Error(prefix + 'Expected four columns.')
    if (key !== date) throw Error(prefix + 'Select a file for ' + date + '.')
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
      throw Error(prefix + 'Use 24-hour time HH:MM.')
    if (!/^-?\d{1,8}(\.\d{1,2})?$/.test(value))
      throw Error(prefix + 'Use rupees with up to two decimal places.')
    const amount = value.startsWith('-') ? -paise(value.slice(1)) : paise(value)
    if (amount === 0) throw Error(prefix + 'Amount cannot be zero.')
    if (!/^[\w.-]{1,80}$/.test(ref))
      throw Error(prefix + 'Use an alphanumeric reference without spaces.')
    if (refs.has(ref.toUpperCase()))
      throw Error(prefix + 'Duplicate reference. Check the original file.')
    refs.add(ref.toUpperCase())
    // References are needed for duplicate validation only.
    return { time, amount }
  })
}

// Opt-in conversion for single-day, already completed merchant transactions.
// Never return the source rows, unknown columns or provider identifiers.
export function merchantCSV(text: string, date: string) {
  const lines = text.trim().split(/\r?\n/)
  const keys = lines
    .shift()!
    .split(',')
    .map((s) => s.toLowerCase().trim())
  if (
    !lines.length ||
    lines.length > 5000 ||
    keys.length !== 6 ||
    new Set(keys).size !== 6 ||
    !['date', 'time', 'amount', 'reference', 'status', 'type'].every((k) =>
      keys.includes(k),
    )
  )
    throw Error('Check merchant columns.')
  const normalized = lines.map((line) => {
    const cells = line.split(',').map((s) => s.trim())
    const get = (name: string) => cells[keys.indexOf(name)]
    if (
      cells.length !== 6 ||
      !/^(success|completed|successful)$/i.test(get('status')) ||
      !/^(credit|debit|refund)$/i.test(get('type')) ||
      !/^\d{1,8}(\.\d\d?)?$/.test(get('amount'))
    )
      throw Error(
        'Use completed payments with positive amounts and credit, debit or refund.',
      )
    const clock = get('time')
    if (!/^\d\d:\d\d(:[0-5]\d)?$/.test(clock))
      throw Error('Use 24-hour time HH:MM.')
    const value = (/^credit$/i.test(get('type')) ? '' : '-') + get('amount')
    return [get('date'), clock.slice(0, 5), value, get('reference')].join(',')
  })
  return parseCSV([header, ...normalized].join('\n'), date)
}

type Group = Payment & { receipts: number; cash: Entry[]; upi: Entry[] }
export function inspectReceipts(day: Day, payments: Payment[]) {
  const groups = new Map<string, Group>()
  function group(time: string, amount: number) {
    const key = time + '/' + amount
    if (!groups.has(key))
      groups.set(key, { time, amount, receipts: 0, cash: [], upi: [] })
    return groups.get(key)!
  }
  for (const row of day.entries) {
    if (movement(row)) continue
    const { cash, upi } = amounts(row)
    if (upi) group(row.time, upi).upi.push(row)
    else if (cash) group(row.time, cash).cash.push(row)
  }
  let total = 0
  for (const p of payments) {
    total += p.amount
    group(p.time, p.amount).receipts++
  }
  const issues: ReceiptIssue[] = []
  let pairs = 0
  let possible: Entry | undefined
  for (const { time, amount, upi, cash, receipts } of groups.values()) {
    if (!receipts && !upi.length) continue
    if (receipts === 1 && upi.length === 1 && !cash.length) {
      pairs++
      continue
    }
    const ambiguous =
      receipts > 1 ||
      upi.length > 1 ||
      (receipts > 0 && cash.length + upi.length > 1)
    const reason = ambiguous
      ? 'Ambiguous'
      : receipts
        ? 'Receipt only'
        : 'Ledger only'
    issues.push({ time, amount, receipts, upi: upi.length, reason })
    if (!ambiguous && receipts === 1 && cash.length === 1 && !cash[0].returnOf)
      possible = cash[0]
  }
  const before = summarize({ ...day, upi: total })
  const candidate =
    !day.locked &&
    issues.length === 1 &&
    before.variance === 0 &&
    before.upiDiff === issues[0].amount &&
    before.cashDiff === -issues[0].amount
      ? possible
      : undefined
  return { total, pairs, issues, candidate, before }
}

// Persist only group summaries. A confirmed move must be checked against the
// corrected entries, not the preview that proposed the change.
export function compareForSave(day: Day, payments: Payment[], move: boolean) {
  const next = move ? confirmCorrection(day, payments) : day
  const { total, pairs, issues } = inspectReceipts(next, payments)
  const comparison: ReceiptCheck = { pairs, issues }
  return { next: { ...next, upi: total }, comparison }
}

export function confirmCorrection(day: Day, payments: Payment[]): Day {
  const { candidate, total, issues } = inspectReceipts(day, payments)
  if (!candidate)
    throw Error(
      'No single cash entry reconciles this day. Review the payments manually.',
    )
  const result: Day = {
    ...day,
    upi: total,
    entries: day.entries.map((e) =>
      e === candidate ? { ...e, channel: 'upi' } : e,
    ),
    corrections: [
      ...(day.corrections ?? []),
      {
        entryId: candidate.id,
        kind: candidate.kind,
        time: candidate.time,
        title: candidate.title,
        amount: issues[0].amount,
        checkedAt: new Date().toISOString(),
      },
    ],
  }
  if (summarize(result).mismatch)
    throw Error('Balances changed. Compare the file again.')
  return result
}
