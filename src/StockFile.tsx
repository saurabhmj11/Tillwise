import { useState, useEffect } from 'react'
import { FileSpreadsheet, Download } from 'lucide-react'
import { t } from './language'
import { dateKey, type Book } from './ledger'
import { balance } from './inventory'
import { money } from './money'
import { opening, sample, stockCSV } from './monthStock'

export function downloadText(name: string, body: string) {
  const fileType = name.endsWith('.csv')
    ? 'text/csv'
    : name.endsWith('.json')
      ? 'application/json'
      : 'text/plain'
  if (window.tillwiseFiles) {
    window.tillwiseFiles.postMessage(JSON.stringify({ name, body }))
    return
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([body], { type: fileType + ';charset=utf-8' }),
  )
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
export function StockDownload({ book, month }: { book: Book; month: string }) {
  return (
    <div className="csv-tools">
      <button
        type="button"
        className="outline"
        onClick={() =>
          downloadText(
            'Tillwise-stock-' + month + '.csv',
            stockCSV(book, month),
          )
        }
      >
        <Download />
        {t('Download stock CSV')} · {month}
      </button>
      <small>
        {t(
          'Item sales move stock. Amount-only sales are listed separately. This month runs through today.',
        )}
      </small>
    </div>
  )
}

export function OpeningFile({
  book,
  date,
  save,
}: {
  book: Book
  date: string
  save: (b: Book, msg: string) => void
}) {
  const [preview, set] = useState<Book>()
  const [error, fail] = useState('')
  const [request, requestFile] = useState('')
  const port = window.tillwiseFiles
  useEffect(() => {
    if (!port || !request) return
    function response(event: MessageEvent) {
      const result = JSON.parse(event.data)
      if (result.stockRequest !== request) return
      requestFile('')
      if (result.error) {
        fail(result.error)
        return
      }
      if (typeof result.csv !== 'string') return
      try {
        set(opening(book, result.csv, date))
      } catch (err) {
        fail((err as Error).message)
      }
    }
    port.addEventListener('message', response)
    return () => port.removeEventListener('message', response)
  }, [port, request, book, date])
  const month = date.slice(0, 7)
  const changes =
    preview?.products?.filter((p) => !book.products?.includes(p)) ?? []
  const current = new Map(balance(book).map((p) => [p.id, p]))
  const after = new Map(
    preview ? balance(preview).map((p) => [p.id, p.left]) : [],
  )
  return (
    <details className="csv-tools">
      <summary>
        <FileSpreadsheet />
        {t('Opening stock CSV')} · {month}
      </summary>
      <p>
        {t(
          'Use one row per product. Rate is the selling price in rupees. Match existing names and units before recording stock movements.',
        )}
      </p>
      <button
        type="button"
        className="link"
        onClick={() => downloadText('Tillwise-opening.csv', sample)}
      >
        {t('Get example CSV')}
      </button>
      {port ? (
        <button
          type="button"
          className="outline"
          disabled={!!request}
          onClick={() => {
            const stockRequest = crypto.randomUUID()
            set(undefined)
            fail('')
            requestFile(stockRequest)
            port.postMessage(JSON.stringify({ stockRequest }))
          }}
        >
          {t('Choose stock CSV')}
        </button>
      ) : (
        <label>
          {t('Choose stock CSV')}
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={async (e) => {
              const input = e.currentTarget,
                file = input.files?.[0]
              set(undefined)
              fail('')
              if (!file) return
              try {
                if (file.size > 512 * 1024)
                  throw Error('Choose a CSV up to 512 KB.')
                const candidate = opening(book, await file.text(), date)
                if (input.files?.[0] === file) set(candidate)
              } catch (err) {
                if (input.files?.[0] === file) fail((err as Error).message)
              }
            }}
          />
        </label>
      )}
      {preview && (
        <>
          <strong>
            {t('Review before applying')} · {changes.length}
          </strong>
          <div className="csv-list">
            {changes.map((p) => {
              const old = current.get(p.id)
              return (
                <div key={p.id}>
                  <b>{p.name}</b>
                  <p>
                    {old ? old.left / 1000 + ' → ' : ''}
                    {after.get(p.id)! / 1000} {t(p.unit)} ·{' '}
                    {old ? money(old.price) + ' → ' : ''}
                    {money(p.price)}
                  </p>
                </div>
              )
            })}
          </div>
          <p>
            {t('Only listed products change. No sale or purchase is recorded.')}
          </p>
          <button
            type="button"
            className="primary"
            onClick={() => {
              try {
                if (date !== dateKey())
                  throw Error('Open today to make changes.')
                save(preview, 'Opening stock saved')
              } catch (e) {
                fail((e as Error).message)
              }
            }}
          >
            {t('Apply opening stock')}
          </button>
        </>
      )}
      {error && <p role="alert">{t(error)}</p>}
    </details>
  )
}

// Use the system document picker for text input inside the Android WebView.
export function ReadDocument({
  label,
  backup = false,
  onRead,
  onError,
}: {
  label: string
  backup?: boolean
  onRead: (s: string) => void
  onError: (s: string) => void
}) {
  const [id, select] = useState('')
  useEffect(() => {
    const port = window.tillwiseFiles
    if (!id || !port) return
    function receive(e: MessageEvent) {
      const v = JSON.parse(e.data)
      if (v.stockRequest !== id) return
      select('')
      if (v.error) onError(v.error)
      else if (typeof v.csv === 'string') onRead(v.csv)
    }
    port.addEventListener('message', receive)
    return () => port.removeEventListener('message', receive)
  }, [id, onRead, onError])
  return (
    <button
      type="button"
      className="outline"
      disabled={!!id}
      onClick={() => {
        const stockRequest = crypto.randomUUID()
        select(stockRequest)
        window.tillwiseFiles?.postMessage(
          JSON.stringify({ stockRequest, backup }),
        )
      }}
    >
      {t(label)}
    </button>
  )
}
