import { useState } from 'react'
import type { Book } from './ledger'
import { dateKey } from './ledger'
import { book as validBook } from './storage'

export function Backup({
  current,
  download,
  restore,
}: {
  current: Book
  download: (name: string, text: string) => void
  restore: (b: Book) => void
}) {
  const [candidate, set] = useState<Book>()
  const [error, fail] = useState('')
  const [confirmed, confirm] = useState(false)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!candidate || !confirmed) return
        try {
          restore(candidate)
        } catch (err) {
          fail((err as Error).message)
        }
      }}
    >
      <p>
        Back up your personal shop, stock and reports. Keep this unencrypted
        file private. The demo is separate.
      </p>
      <button
        type="button"
        className="outline"
        onClick={() =>
          download(
            'Tillwise-shop-' + dateKey() + '.json',
            JSON.stringify({ format: 'tillwise-shop-1', shop: current }),
          )
        }
      >
        Download shop backup
      </button>
      <label>
        Choose a shop backup
        <input
          type="file"
          accept=".json,application/json"
          onChange={async (e) => {
            const input = e.currentTarget,
              file = input.files?.[0]
            set(undefined)
            confirm(false)
            fail('')
            if (!file) return
            try {
              if (file.size > 12000000) throw Error()
              const data = JSON.parse(await file.text())
              if (data?.format !== 'tillwise-shop-1' || !validBook(data.shop))
                throw Error()
              if (input.files?.[0] === file) set(data.shop)
            } catch {
              if (input.files?.[0] === file)
                fail(
                  'Cannot read this Tillwise shop backup. Nothing was replaced.',
                )
            }
          }}
        />
      </label>
      {candidate && (
        <>
          <p>
            {candidate.name} · {candidate.products?.length ?? 0} products ·{' '}
            {Object.keys(candidate.days).length} days ·{' '}
            {candidate.reports.length} reports
          </p>
          <label>
            <input
              type="checkbox"
              style={{ width: 24, height: 24 }}
              checked={confirmed}
              onChange={(e) => confirm(e.target.checked)}
            />
            Replace my entire personal shop with this file. Any newer entries
            will be lost.
          </label>
          <button className="primary danger" disabled={!confirmed}>
            Restore personal shop
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </form>
  )
}
