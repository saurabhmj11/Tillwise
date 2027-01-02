import { summary } from './operations'
import { ReadDocument } from './StockFile'
import { protect, unpack } from './vault'
import { local as L } from './GapReview'
import { t } from './language'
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
  const [password, change] = useState('')
  const [busy, wait] = useState(false)
  const previous = localStorage.getItem('tillwise-previous')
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
        {t(
          'Back up your personal shop, stock and reports. Keep this unencrypted file private. The demo is separate.',
        )}
      </p>
      <button
        type="button"
        className="outline"
        onClick={() =>
          download(
            'Tillwise-shop-' + dateKey() + '.json',
            JSON.stringify({ format: 'tillwise-shop-2', shop: current }),
          )
        }
      >
        {t('Download shop backup')}
      </button>
      <label>
        {L('Backup password · 12+ characters', 'बैकअप पासवर्ड · कम से कम 12 अक्षर')}
        <input
          type="password"
          autoComplete="off"
          value={password}
          onChange={(e) => change(e.target.value)}
        />
      </label>
      <small>
        {L(
          'Enter the same password before choosing an encrypted file. A lost password cannot be recovered.',
          'एन्क्रिप्टेड फ़ाइल चुनने से पहले वही पासवर्ड लिखें। खोया पासवर्ड वापस नहीं मिलेगा।',
        )}
      </small>
      <button
        type="button"
        className="primary"
        disabled={busy || password.length < 12}
        onClick={async () => {
          wait(true)
          fail('')
          try {
            download(
              'Tillwise-protected-' + dateKey() + '.json',
              await protect(
                JSON.stringify({ format: 'tillwise-shop-2', shop: current }),
                password,
              ),
            )
          } catch {
            fail(
              L('Could not encrypt this backup.', 'बैकअप एन्क्रिप्ट नहीं हो पाया।'),
            )
          } finally {
            wait(false)
          }
        }}
      >
        {L('Download encrypted backup', 'एन्क्रिप्टेड बैकअप डाउनलोड करें')}
      </button>
      <small>
        {L(
          'Use this build or newer to restore new backups. Older backups still open here.',
          'नए बैकअप इसी या नए संस्करण में खोलें। पुराने बैकअप भी यहाँ खुलेंगे।',
        )}
      </small>
      {previous && (
        <button
          type="button"
          className="outline"
          onClick={() => {
            set(undefined)
            confirm(false)
            fail('')
            try {
              const data = JSON.parse(previous)
              if (
                !['tillwise-shop-1', 'tillwise-shop-2'].includes(
                  data?.format,
                ) ||
                !validBook(data.shop)
              )
                throw Error()
              set(data.shop)
            } catch {
              fail(
                'Cannot read this Tillwise shop backup. Nothing was replaced.',
              )
            }
          }}
        >
          {L('Preview previous local copy', 'पिछली स्थानीय प्रति देखें')}
        </button>
      )}
      {window.tillwiseFiles ? (
        <ReadDocument
          backup
          label="Choose a shop backup"
          onError={fail}
          onRead={async (raw) => {
            set(undefined)
            confirm(false)
            fail('')
            try {
              const data = await unpack(raw, password)
              if (
                !['tillwise-shop-1', 'tillwise-shop-2'].includes(
                  data?.format,
                ) ||
                !validBook(data.shop)
              )
                throw Error()
              set(data.shop)
            } catch {
              fail(
                'Cannot read this Tillwise shop backup. Nothing was replaced.',
              )
            }
          }}
        />
      ) : (
        <label>
          {t('Choose a shop backup')}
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
                const data = await unpack(await file.text(), password)
                if (
                  !['tillwise-shop-1', 'tillwise-shop-2'].includes(
                    data?.format,
                  ) ||
                  !validBook(data.shop)
                )
                  throw Error()
                if (input.files?.[0] === file) set(data.shop)
              } catch {
                if (input.files?.[0] === file) {
                  input.value = ''
                  fail(
                    'Cannot read this Tillwise shop backup. Nothing was replaced.',
                  )
                }
              }
            }}
          />
        </label>
      )}
      {candidate && (
        <>
          <p>
            {candidate.name} · {candidate.products?.length ?? 0}{' '}
            {t('products ·')} {Object.keys(candidate.days).length} {t('days ·')}{' '}
            {candidate.reports.length} {t('reports')}
          </p>
          <p role="status">
            {L(
              'File checked · last day / entries',
              'फ़ाइल जाँची · आखिरी दिन / एंट्री',
            )}{' '}
            · {summary(candidate).last} / {summary(candidate).entries}
            <br />
            {L('This phone', 'इस फोन पर')} · {summary(current).last} /{' '}
            {summary(current).entries}
          </p>
          {JSON.stringify(candidate) === JSON.stringify(current) ? (
            <strong>
              {L('Exact match with this shop', 'इस दुकान से पूरी तरह मेल')}
            </strong>
          ) : (
            <p className="short">
              {L(
                'Books differ. Save your current shop before replacing it. Copies cannot be merged.',
                'किताबें अलग हैं। बदलने से पहले अपनी दुकान का बैकअप लें। दोनों जुड़ नहीं सकतीं।',
              )}
            </p>
          )}
          <label>
            <input
              type="checkbox"
              style={{ width: 24, height: 24 }}
              checked={confirmed}
              onChange={(e) => confirm(e.target.checked)}
            />
            {t(
              'Replace my entire personal shop with this file. Any newer entries will be lost.',
            )}
          </label>
          <button className="primary danger" disabled={!confirmed}>
            {t('Restore personal shop')}
          </button>
        </>
      )}
      {error && <p role="alert">{t(error)}</p>}
    </form>
  )
}
