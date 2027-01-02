import type { Book, Entry } from './ledger.ts'
export function validAccount(e: Entry) {
  return (
    e.account === undefined ||
    ((e.kind === 'Credit sale' ||
      e.kind === 'Collection' ||
      (e.kind === 'Expense' && !!e.returnOf)) &&
      typeof e.account === 'string' &&
      !!e.account.trim() &&
      e.account.length <= 32)
  )
}
export function accounts(book: Book) {
  const rows = new Map<
    string,
    { label: string; due: number; history: { date: string; entry: Entry }[] }
  >()
  for (const date of Object.keys(book.days).sort()) {
    const changed = new Set<string>()
    for (const entry of book.days[date].entries) {
      if (!validAccount(entry)) throw Error('Check customer label.')
      if (!entry.account) continue
      const label = entry.account.trim().replace(/\s+/g, ' ')
      const key = label.normalize().toLowerCase()
      const row = rows.get(key) ?? {
        label,
        due: 0,
        history: [] as { date: string; entry: Entry }[],
      }
      row.due +=
        entry.kind === 'Collection' || entry.returnOf
          ? -entry.amount
          : entry.amount
      row.history.push({ date, entry })
      rows.set(key, row)
      changed.add(key)
    }
    for (const key of changed) {
      const { due, label } = rows.get(key)!
      if (due < 0 || !Number.isSafeInteger(due))
        throw Error(
          'Check collections for ' +
            label +
            ' on ' +
            date +
            '. They cannot exceed recorded credit.',
        )
    }
  }
  return [...rows.values()].sort((a, b) => a.label.localeCompare(b.label))
}
// Apply credit notes to their original bills, then allocate receipts oldest first.
export function ageing(
  row: ReturnType<typeof accounts>[number],
  today: string,
) {
  const notes = new Map<string, number>()
  let paid = 0
  for (const { entry: e } of row.history) {
    if (e.returnOf)
      notes.set(e.returnOf, (notes.get(e.returnOf) ?? 0) + e.amount)
    else if (e.kind === 'Collection') paid += e.amount
  }
  const buckets = { undated: 0, current: 0, recent: 0, older: 0 }
  for (const { entry: e } of row.history
    .filter((r) => r.entry.kind === 'Credit sale')
    .sort((a, b) =>
      (a.date + a.entry.time).localeCompare(b.date + b.entry.time),
    )) {
    const due = e.amount - (notes.get(e.id) ?? 0),
      used = Math.min(paid, due)
    paid -= used
    const days = e.dueOn
      ? (Date.parse(today) - Date.parse(e.dueOn)) / 86400000
      : 0
    buckets[
      !e.dueOn
        ? 'undated'
        : days <= 0
          ? 'current'
          : days <= 30
            ? 'recent'
            : 'older'
    ] += due - used
  }
  return buckets
}
export function validAccounts(b: Book) {
  try {
    accounts(b)
    return true
  } catch {
    return false
  }
}
