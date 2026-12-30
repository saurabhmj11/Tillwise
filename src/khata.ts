import type { Book, Entry } from './ledger.ts'
export function validAccount(e: Entry) {
  return (
    e.account === undefined ||
    ((e.kind === 'Credit sale' || e.kind === 'Collection') &&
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
      row.due += entry.kind === 'Collection' ? -entry.amount : entry.amount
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
export function validAccounts(b: Book) {
  try {
    accounts(b)
    return true
  } catch {
    return false
  }
}
