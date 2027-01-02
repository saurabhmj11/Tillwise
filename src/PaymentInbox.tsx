import { amounts } from './payments'
import { suggest, accounts } from './counter'
import { local as L } from './GapReview'
import { useState, useSyncExternalStore } from 'react'
import { BellRing, X } from 'lucide-react'
import { type Book, type Entry, dateKey, freshDay, updateDay } from './ledger'
import { t } from './language'
import { money } from './money'
import { Shop } from './Shop'

type Alert = {
  source?: string
  receiver?: 'same' | 'different' | 'unknown' | 'unset' | 'demo'
  token: string
  at: number
  paise: number
  demo: boolean
}
type Snapshot = { rows: Alert[]; listening: boolean; enabled: boolean }
let feed: Snapshot | undefined
const listeners = new Set<() => void>()
function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
function receive(data: string) {
  const next: Snapshot = JSON.parse(data)
  if (
    !Array.isArray(next.rows) ||
    next.rows.length > 1000 ||
    !next.rows.every(
      (r) =>
        typeof r.demo === 'boolean' &&
        /^[a-f0-9-]{36}$/.test(r.token) &&
        Number.isSafeInteger(r.at) &&
        r.at > 0 &&
        Number.isSafeInteger(r.paise) &&
        r.paise > 0 &&
        r.paise <= 9999999999,
    )
  )
    return
  feed = next
  listeners.forEach((f) => f())
}
// No web or network endpoint. Only the packaged, offline Android page gets a port.
declare global {
  interface Window {
    tillwiseFiles?: MessagePort
  }
}
if (location.origin === 'https://tillwise.invalid') {
  window.addEventListener('message', (e) => {
    if (
      window.tillwiseFiles ||
      e.ports.length !== 1 ||
      e.data !== 'local-files'
    )
      return
    const port = e.ports[0]
    window.tillwiseFiles = port
    port.onmessage = (e) => receive(e.data)
    port.postMessage('ready')
  })
}
function receiverLabel(r: Alert) {
  if (r.demo) return ''
  if (r.receiver === 'same')
    return t('Receiving ID matches the alert. Verify in the merchant app.')
  if (r.receiver === 'different')
    return t(
      'Different receiving ID. Check the merchant app before recording manually.',
    )
  if (r.receiver === 'unset')
    return t('Set a receiving UPI ID in the receiving app.')
  return t('Receiving ID unclear. Verify the account in the merchant app.')
}
function forget(token: string) {
  window.tillwiseFiles?.postMessage(JSON.stringify({ dismiss: token }))
}
function stamp(r: Alert) {
  const d = new Date(r.at)
  return { date: dateKey(d), time: d.toTimeString().slice(0, 5) }
}
export function PaymentInbox({
  book,
  demo,
  save,
}: {
  book: Book
  demo: boolean
  save: (b: Book) => boolean
}) {
  const snapshot = useSyncExternalStore(subscribe, () => feed)
  const [show, setShow] = useState(false)
  const [token, choose] = useState('')
  const [basket, items] = useState(false)
  const [confirmed, check] = useState(false)
  const [error, fail] = useState('')
  function reset() {
    choose('')
    items(false)
    check(false)
    fail('')
  }
  if (!snapshot) return null
  const rows = snapshot.rows.filter(
    (r) =>
      r.demo === demo &&
      !book.reminders?.some((x) => x.id === r.token) &&
      !book.days[stamp(r).date]?.entries.some((e) => e.id === r.token),
  )
  const selected = rows.find((r) => r.token === token)
  const source = demo
    ? t('Fictional shop')
    : (selected?.source ?? L('Merchant apps', 'व्यापारी ऐप'))
  const suggestions =
    show && selected && stamp(selected).date === dateKey()
      ? suggest(book, selected.paise)
      : []
  const repayments = selected
    ? accounts(book).filter((c) => c.due >= selected.paise)
    : []
  function record(r: Alert, sale?: Entry) {
    if (
      !feed?.rows.some(
        (a) =>
          a.token === r.token &&
          a.paise === r.paise &&
          a.demo === demo &&
          a.receiver !== 'different',
      ) ||
      Date.now() < r.at ||
      Date.now() - r.at >= 86400000
    )
      throw Error('Alert expired. Check the payment app.')
    const { date, time } = stamp(r)
    const day = book.days[date] ?? freshDay()
    if (day.entries.some((e) => e.id === r.token))
      throw Error('Already recorded')
    if (
      sale &&
      (amounts(sale).upi !== r.paise ||
        (sale.kind !== 'Sale' && sale.kind !== 'Collection'))
    )
      throw Error('Basket must match this payment.')
    const entry: Entry = {
      kind: 'Sale',
      channel: 'upi',
      amount: r.paise,
      title: 'UPI',
      ...sale,
      id: r.token,
      time,
    }
    const entries = [entry, ...day.entries].sort((a, b) =>
      b.time.localeCompare(a.time),
    )
    if (!save(updateDay(book, date, { ...day, entries }))) return
    forget(r.token)
    reset()
  }
  const day = selected && book.days[stamp(selected).date]
  const possible =
    selected && day?.entries.filter((e) => amounts(e).upi === selected.paise)
  return (
    <>
      <button
        type="button"
        className="incoming"
        onClick={() => {
          reset()
          setShow(true)
        }}
      >
        <BellRing />
        <span>
          {source} · {t('Pending payments')} <b>{rows.length}</b>
          <small>
            {demo
              ? t('Test alerts only. Switch to My shop for merchant apps.')
              : !snapshot.enabled
                ? t('Choose a merchant app in the receiving app.')
                : snapshot.listening
                  ? t('Listening · confirm in the merchant app')
                  : t('Disconnected · check the merchant app')}
          </small>
        </span>
      </button>
      {show && (
        <dialog
          key={token}
          className="incoming-dialog"
          aria-label={t('Pending payments')}
          ref={(el) => {
            if (el && !el.open) el.showModal()
          }}
          onCancel={() => setShow(false)}
        >
          <header>
            <h2>{t('Pending payments')}</h2>
            <button aria-label={t('Dismiss')} onClick={() => setShow(false)}>
              <X />
            </button>
          </header>
          <p>
            {source} ·{' '}
            {t(
              'Alerts can be missed or repeated. Check the merchant app. Pending alerts expire within 24 hours.',
            )}
          </p>
          {selected ? (
            <>
              <h2>
                {money(selected.paise)} · {stamp(selected).date}{' '}
                {stamp(selected).time}
              </h2>
              {!demo && <p role="status">{receiverLabel(selected)}</p>}
              {!!possible?.length && (
                <p role="alert" className="short">
                  {t('Same amount already recorded at')}{' '}
                  {possible.map((e) => e.time).join(', ')}.{' '}
                  {t('Only add a separate sale.')}
                </p>
              )}
              {selected.receiver === 'different' ? null : day?.locked ? (
                <p>{t('This day is closed.')}</p>
              ) : basket ? (
                <Shop
                  start="Sell items"
                  book={book}
                  date={stamp(selected).date}
                  paymentAmount={selected.paise}
                  save={(next) => {
                    const sale = next.days[stamp(selected).date].entries.find(
                      (e) => !day?.entries.some((old) => old.id === e.id),
                    )
                    if (!sale) throw Error('Check basket total.')
                    record(selected, sale)
                  }}
                />
              ) : (
                <div className="csv-tools">
                  {stamp(selected).date === dateKey() &&
                    !!book.products?.length && (
                      <button className="outline" onClick={() => items(true)}>
                        {t('Select items for this payment')}
                      </button>
                    )}
                  <label className="verify-payment">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => check(e.target.checked)}
                    />
                    {demo
                      ? L(
                          'I checked this fictional payment.',
                          'मैंने डेमो भुगतान जाँचा।',
                        )
                      : L(
                          'I verified this payment in the merchant app.',
                          'मैंने व्यापारी ऐप में भुगतान जाँचा।',
                        )}
                  </label>
                  {suggestions.length > 0 && (
                    <>
                      <strong>
                        {L(
                          'Possible baskets · check items',
                          'संभावित बिक्री · सामान जाँचें',
                        )}{' '}
                        ({suggestions.length})
                      </strong>
                      {suggestions.slice(0, 3).map((s) => (
                        <button
                          key={s.id}
                          disabled={!confirmed}
                          className="outline"
                          onClick={() => {
                            try {
                              record(selected, s)
                            } catch (e) {
                              fail((e as Error).message)
                            }
                          }}
                        >
                          {L('Record sale', 'बिक्री सहेजें')} · {s.title} ·{' '}
                          {money(s.amount)}
                        </button>
                      ))}
                    </>
                  )}
                  {repayments.length > 0 && (
                    <details>
                      <summary>
                        {L('Credit repayment instead?', 'उधार की वसूली?')}
                      </summary>
                      {repayments.map((c) => (
                        <button
                          className="outline"
                          key={c.label}
                          disabled={!confirmed}
                          onClick={() => {
                            try {
                              record(selected, {
                                kind: 'Collection',
                                channel: 'upi',
                                id: selected.token,
                                amount: selected.paise,
                                title: 'Collection',
                                account: c.label,
                                time: stamp(selected).time,
                              })
                            } catch (e) {
                              fail((e as Error).message)
                            }
                          }}
                        >
                          {t('Collect from')} {c.label} ·{' '}
                          {money(selected.paise)}
                        </button>
                      ))}
                    </details>
                  )}
                  <button
                    className="primary"
                    disabled={!confirmed}
                    onClick={() => {
                      try {
                        record(selected)
                      } catch (e) {
                        fail((e as Error).message)
                      }
                    }}
                  >
                    {t('Save UPI sale without items')}
                  </button>
                  <small>{t('No items means no stock change.')}</small>
                </div>
              )}
              <details>
                <summary>{L('Check later', 'बाद में जाँचें')}</summary>
                <p>
                  {L(
                    'Keep only amount and time in Owner desk until cleared, including in backups. No sale is added.',
                    'मालिक पटल और बैकअप में हटाने तक सिर्फ़ रकम व समय रखें। बिक्री नहीं जुड़ेगी।',
                  )}
                </p>
                <button
                  className="outline"
                  onClick={() => {
                    try {
                      if (
                        save({
                          ...book,
                          reminders: [
                            ...(book.reminders ?? []),
                            {
                              ...stamp(selected),
                              id: selected.token,
                              amount: selected.paise,
                            },
                          ],
                        })
                      ) {
                        forget(selected.token)
                        reset()
                      }
                    } catch (e) {
                      fail((e as Error).message)
                    }
                  }}
                >
                  {L('Keep reminder', 'याद रखें')}
                </button>
              </details>
              {error && <p role="alert">{t(error)}</p>}
              <button
                className="link"
                onClick={() => {
                  forget(selected.token)
                  reset()
                }}
              >
                {t('Skip · already recorded or not a sale')}
              </button>
              <button className="outline" onClick={reset}>
                {t('Back')}
              </button>
            </>
          ) : (
            <>
              {!rows.length && <p>{t('No payments waiting')}</p>}
              {rows.map((r) => (
                <button
                  className="outline spread"
                  key={r.token}
                  onClick={() => {
                    reset()
                    choose(r.token)
                  }}
                >
                  <span>
                    {!demo && r.source && r.source + ' · '}
                    {stamp(r).date} · {stamp(r).time}
                    {!demo && (
                      <small style={{ display: 'block' }}>
                        {receiverLabel(r)}
                      </small>
                    )}
                  </span>
                  <b>{money(r.paise)}</b>
                </button>
              ))}
            </>
          )}
        </dialog>
      )}
    </>
  )
}
