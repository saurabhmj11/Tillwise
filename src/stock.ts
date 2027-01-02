import { freshDay, updateDay } from './ledger.ts'
import type { Book, Channel, Entry } from './ledger.ts'
import { lineTotal, type Line } from './inventory.ts'
export { balance, lineTotal, quantity } from './inventory.ts'
export function postStock(
  book: Book,
  date: string,
  lines: Line[],
  kind: 'Expense' | 'Sale' | 'Credit sale',
  channel: Channel,
  note: string,
  splitUpi?: number,
  dueOn?: string,
) {
  const day = book.days[date] ?? freshDay()
  if (kind === 'Credit sale' && !note.trim())
    throw Error('Add a customer label for this credit sale.')
  const amount = lines.reduce((n, l) => n + lineTotal(l), 0)
  const title = [
    kind === 'Expense' ? 'Stock purchase' : note.trim(),
    ...lines.map((l) => l.name + ' × ' + l.qty / 1000 + ' ' + l.unit),
  ]
    .filter(Boolean)
    .join(' · ')
  const entry: Entry = {
    splitUpi,
    dueOn,
    supplier: kind === 'Expense' ? note.trim() || undefined : undefined,
    account: kind === 'Credit sale' ? note.trim() : undefined,
    id: crypto.randomUUID(),
    kind,
    amount,
    channel,
    title,
    lines,
    time: new Date().toTimeString().slice(0, 5),
  }
  return updateDay(book, date, {
    ...day,
    entries: [entry, ...day.entries].sort((a, b) =>
      b.time.localeCompare(a.time),
    ),
  })
}
