import { useState, useEffect } from 'react'
import { protect, unpack } from './vault'
import {
  type Book,
  dateKey,
  freshDay,
  paise,
  updateDay,
  summarize,
} from './ledger'
import { interpret, post } from './counter'
import { local as L } from './GapReview'
import { money } from './money'
import { t } from './language'
import { Shop } from './Shop'
const key = 'tillwise-screen-lock'
function read() {
  try {
    return localStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}
// A convenience screen lock on one device. It does not encrypt the book.
export function useAccess() {
  const [seal, set] = useState(read),
    [open, allow] = useState(false),
    [staff, staffMode] = useState('')
  function lock() {
    allow(false)
    staffMode('')
  }
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (!e.key || e.key === key) {
        set(read())
        lock()
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  useEffect(() => {
    if (!seal || !open) return
    let timer: number
    function reset() {
      clearTimeout(timer)
      timer = window.setTimeout(lock, 300000)
    }
    const events = ['pointerdown', 'keydown', 'input', 'scroll']
    reset()
    for (const event of events) window.addEventListener(event, reset)
    return () => {
      clearTimeout(timer)
      for (const event of events) window.removeEventListener(event, reset)
    }
  }, [seal, open])
  return {
    enabled: !!seal,
    locked: !!seal && !open,
    lock,
    staff,
    start: (label: string) => {
      allow(false)
      staffMode(label)
    },
    async unlock(password: string) {
      if (
        !seal ||
        JSON.parse(seal).format !== 'tillwise-protected-1' ||
        (await unpack(seal, password))?.purpose !== 'screen' ||
        read() !== seal
      )
        throw Error()
      allow(true)
      staffMode('')
    },
    async enable(password: string) {
      const next = await protect(
        JSON.stringify({ purpose: 'screen' }),
        password,
      )
      if (read()) throw Error()
      localStorage.setItem(key, next)
      set(next)
      allow(true)
    },
    async disable(password: string) {
      if (
        !seal ||
        JSON.parse(seal).format !== 'tillwise-protected-1' ||
        (await unpack(seal, password))?.purpose !== 'screen' ||
        read() !== seal
      )
        throw Error()
      localStorage.removeItem(key)
      set('')
      lock()
    },
  }
}
type Access = ReturnType<typeof useAccess>
export function AccessSettings({
  access,
  done,
}: {
  access: Access
  done: () => void
}) {
  const [error, fail] = useState(false),
    [busy, wait] = useState(false)
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget),
          pwd = String(f.get('password'))
        wait(true)
        fail(false)
        try {
          if (access.enabled) await access.disable(pwd)
          else {
            if (pwd !== f.get('confirm')) throw Error()
            await access.enable(pwd)
          }
          done()
        } catch {
          fail(true)
        } finally {
          wait(false)
        }
      }}
    >
      <p>
        {L(
          'Locks the book on reload or after 5 idle minutes. Unsaved drafts close. This hides screens only. Device storage and the Android companion are separate.',
          'दोबारा खोलने या 5 मिनट निष्क्रिय रहने पर किताब लॉक होती है। अधूरे फ़ॉर्म हटेंगे। केवल स्क्रीन छुपती है। डिवाइस स्टोरेज और Android ऐप अलग हैं।',
        )}
      </p>
      {!access.enabled && (
        <strong>
          {L(
            'Save a backup first. Forgotten passwords cannot be reset here.',
            'पहले बैकअप लें। पासवर्ड भूलने पर यहाँ रीसेट नहीं होगा।',
          )}
        </strong>
      )}
      <label>
        {L('Owner password · 12+ characters', 'मालिक पासवर्ड · 12+ अक्षर')}
        <input
          type="password"
          name="password"
          autoComplete="off"
          minLength={12}
          required
        />
      </label>
      {!access.enabled && (
        <label>
          {L('Repeat password', 'पासवर्ड दोहराएँ')}
          <input type="password" name="confirm" autoComplete="off" required />
        </label>
      )}
      <button className="primary" disabled={busy}>
        {access.enabled
          ? L('Remove lock', 'लॉक हटाएँ')
          : L('Enable lock', 'लॉक लगाएँ')}
      </button>
      {error && (
        <p role="alert">
          {L('Check password and storage.', 'पासवर्ड और स्टोरेज जाँचें।')}
        </p>
      )}
    </form>
  )
}
export function Locked({
  access,
  book,
  save,
}: {
  access: Access
  book: Book
  save: (next: Book) => boolean
}) {
  const [error, fail] = useState(''),
    [busy, wait] = useState(false),
    [status, say] = useState(''),
    [items, show] = useState(false)
  const [date] = useState(dateKey)
  const day = book.days[date] ?? freshDay()
  const staff = access.staff
  return (
    <main className="screen-lock">
      <section className="card shop-assistant">
        <h1>Tillwise · {staff || L('Locked', 'लॉक')}</h1>
        {staff && (
          <>
            <b>
              {book.name} · {date}
            </b>
            {status && <p role="status">{status}</p>}
            {items ? (
              <>
                <Shop
                  book={book}
                  start="Sell items"
                  date={date}
                  staff
                  save={(b, msg) => {
                    if (save(b)) {
                      show(false)
                      say(msg)
                    }
                  }}
                />
                <button onClick={() => show(false)}>{t('Back')}</button>
              </>
            ) : (
              <>
                {book.products?.length ? (
                  <button className="primary" onClick={() => show(true)}>
                    {t('Sell items')}
                  </button>
                ) : null}
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    fail('')
                    say('')
                    try {
                      if (dateKey() !== date)
                        throw Error('Open today to make changes.')
                      const f = new FormData(e.currentTarget),
                        n = paise(String(f.get('amount')))
                      const entry = interpret(
                        book,
                        (n / 100).toFixed(2) + ' ' + f.get('method'),
                      )
                      if (
                        save(
                          post(book, date, {
                            ...entry,
                            title: staff + ' · ' + entry.title,
                          }),
                        )
                      ) {
                        say(t('Sale') + ' · ' + money(n) + ' ' + t('saved'))
                        e.currentTarget.reset()
                      }
                    } catch (err) {
                      fail((err as Error).message)
                    }
                  }}
                >
                  <label>
                    {t('Amount (₹)')}
                    <input name="amount" inputMode="decimal" required />
                  </label>
                  <select aria-label={t('Payment')} name="method">
                    <option value="cash">{t('Cash')}</option>
                    <option value="upi">
                      {L(
                        'UPI · verified in merchant app',
                        'UPI · व्यापारी ऐप में जाँचा',
                      )}
                    </option>
                  </select>
                  <button className="primary">
                    {L('Save sale without items', 'बिना सामान बिक्री सहेजें')}
                  </button>
                </form>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    try {
                      const cash = paise(
                        String(new FormData(e.currentTarget).get('cash')),
                      )
                      if (
                        save(
                          updateDay(book, date, {
                            ...day,
                            handovers: [
                              ...(day.handovers ?? []),
                              {
                                label: staff,
                                at: new Date().toISOString(),
                                cash,
                                expected: summarize(day).cash,
                              },
                            ],
                          }),
                        )
                      )
                        access.lock()
                    } catch (err) {
                      fail((err as Error).message)
                    }
                  }}
                >
                  <label>
                    {L(
                      'End shift · cash in drawer (₹)',
                      'शिफ्ट खत्म · गल्ले में नकद (₹)',
                    )}
                    <input name="cash" inputMode="decimal" required />
                  </label>
                  <button className="outline">
                    {L('Hand over and lock', 'सौंपें और लॉक करें')}
                  </button>
                </form>
              </>
            )}
          </>
        )}
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            wait(true)
            fail('')
            try {
              await access.unlock(
                String(new FormData(e.currentTarget).get('password')),
              )
            } catch {
              fail(L('Check owner password.', 'मालिक पासवर्ड जाँचें।'))
            } finally {
              wait(false)
            }
          }}
        >
          <label>
            {L('Owner password', 'मालिक पासवर्ड')}
            <input
              type="password"
              required
              name="password"
              autoComplete="off"
            />
          </label>
          <button className="primary" disabled={busy}>
            {L('Unlock book', 'किताब खोलें')}
          </button>
        </form>
        {error && (
          <strong role="alert" className="short">
            {t(error)}
          </strong>
        )}
      </section>
    </main>
  )
}
