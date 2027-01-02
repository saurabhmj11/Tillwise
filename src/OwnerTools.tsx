import { useState } from 'react'
import {
  type Book,
  type Day,
  freshDay,
  paise,
  updateDay,
  dateKey,
} from './ledger'
import { reconcile } from './operations'
import { local as L } from './GapReview'
import { money, amountText } from './money'
import { t } from './language'
import type { useAccess } from './Access'

export function checksText(day: Day) {
  const lines: string[] = []
  if (day.settlement) {
    const s = day.settlement,
      r = reconcile(day, s)
    lines.push(
      L(
        'UPI received / refunds / fees / bank deposit',
        'UPI प्राप्त / वापसी / शुल्क / बैंक जमा',
      ) +
        ' · ' +
        [s.gross, s.refunds, s.fees, s.received].map(money).join(' / '),
      L('Gaps · receipts / refunds / bank', 'अंतर · रसीद / वापसी / बैंक') +
        ' · ' +
        [r.grossGap, r.refundGap, r.bankGap].map(money).join(' / '),
    )
  }
  for (const h of day.handovers ?? [])
    if (h.review)
      lines.push(
        h.label +
          ' · ' +
          h.at +
          ' · ' +
          L('Drawer / owner / expected', 'गल्ला / मालिक / अपेक्षित') +
          ' · ' +
          [h.cash, h.review.cash, h.expected].map(money).join(' / '),
      )
  return lines
}
export function OwnerTools({
  book,
  date,
  access,
  save,
  setup,
}: {
  book: Book
  date: string
  access: ReturnType<typeof useAccess>
  save: (next: Book) => boolean
  setup: () => void
}) {
  const [error, fail] = useState('')
  const day = book.days[date] ?? freshDay()
  const pending = Object.entries(book.days).flatMap(([d, v]) =>
    (v.handovers ?? []).flatMap((h, i) => (h.review ? [] : [{ d, v, h, i }])),
  )
  function run(fn: () => void) {
    fail('')
    try {
      fn()
    } catch (e) {
      fail((e as Error).message)
    }
  }
  const [values, set] = useState<Record<string, string>>({})
  const fields = ['gross', 'refunds', 'fees', 'received'] as const
  const labels = [
    L('UPI received', 'UPI प्राप्त'),
    L('Refunds', 'वापसी'),
    L('Fees', 'शुल्क'),
    L('Deposited in bank', 'बैंक में जमा'),
  ]
  const raw = (k: (typeof fields)[number]) =>
    values[k] ??
    (day.settlement
      ? amountText(day.settlement[k])
      : k === 'fees' || k === 'refunds'
        ? '0'
        : '')
  function draft() {
    return {
      gross: paise(raw('gross')),
      refunds: paise(raw('refunds')),
      fees: paise(raw('fees')),
      received: paise(raw('received')),
    }
  }
  let gaps
  try {
    gaps = reconcile(day, draft())
  } catch {
    /* incomplete amount */
  }
  return (
    <section className="card shop-assistant owner-tools">
      <h2>
        {L('Owner checks', 'मालिक की जाँच')} · {date}
      </h2>
      {error && <p role="alert">{t(error)}</p>}
      {book.reminders?.map((r) => (
        <article key={r.id}>
          <strong>
            {L('Check merchant app', 'व्यापारी ऐप जाँचें')} · {money(r.amount)}
          </strong>
          <p>
            {r.date} · {r.time}
          </p>
          <button
            onClick={() =>
              run(() =>
                save({
                  ...book,
                  reminders: book.reminders?.filter((x) => x.id !== r.id),
                }),
              )
            }
          >
            {L('Clear reminder only', 'सिर्फ़ याद हटाएँ')}
          </button>
        </article>
      ))}
      {pending.map(({ d, h, i, v }) => (
        <form
          key={d + i}
          onSubmit={(e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            run(() =>
              save(
                updateDay(book, d, {
                  ...v,
                  handovers: v.handovers!.map((item, j) =>
                    j !== i
                      ? item
                      : {
                          ...item,
                          review: {
                            at: new Date().toISOString(),
                            cash: paise(String(f.get('cash'))),
                          },
                        },
                  ),
                }),
              ),
            )
          }}
        >
          <b>
            {h.label} · {d} · {new Date(h.at).toLocaleTimeString()}
          </b>
          <label>
            {L('Owner recount (₹)', 'मालिक की दोबारा गिनती (₹)')}
            <input name="cash" inputMode="decimal" required />
          </label>
          <button className="primary">
            {L('Save and compare counts', 'सहेजकर गिनती मिलाएँ')}
          </button>
        </form>
      ))}
      {checksText(day).map((line, i) => (
        <p key={i}>{line}</p>
      ))}
      <details>
        <summary>{L('UPI settlement', 'UPI सेटलमेंट')}</summary>
        <p>
          {L(
            'Use a payout covering this day only. Include collections. Leave supplier payments out. Fees here do not change sales or counts. Recheck after editing entries.',
            'केवल इस दिन का भुगतान लें। वसूली जोड़ें, सप्लायर भुगतान नहीं। यहाँ शुल्क से बिक्री और गिनती नहीं बदलती। एंट्री बदलने पर फिर जाँचें।',
          )}
        </p>
        {!day.locked && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              run(() =>
                save(updateDay(book, date, { ...day, settlement: draft() })),
              )
            }}
          >
            {fields.map((k, i) => (
              <label key={k}>
                {labels[i]} (₹)
                <input
                  required
                  inputMode="decimal"
                  value={raw(k)}
                  onChange={(e) => set({ ...values, [k]: e.target.value })}
                />
              </label>
            ))}
            {gaps && (
              <p role="status">
                {L(
                  'Gaps · receipts / refunds / bank',
                  'अंतर · रसीद / वापसी / बैंक',
                )}{' '}
                ·{' '}
                {[gaps.grossGap, gaps.refundGap, gaps.bankGap]
                  .map(money)
                  .join(' / ')}
              </p>
            )}
            <button className="primary">
              {L('Save settlement check', 'सेटलमेंट जाँच सहेजें')}
            </button>
          </form>
        )}
      </details>
      <details>
        <summary>{L('Screen lock and staff', 'स्क्रीन लॉक और कर्मचारी')}</summary>
        <button className="outline" onClick={setup}>
          {t('Screen lock')}
        </button>
        {access.enabled && (
          <>
            <button className="outline" onClick={access.lock}>
              {L('Lock now', 'अभी लॉक करें')}
            </button>
            {!day.locked && date === dateKey() && !pending.length && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  const label = String(
                    new FormData(e.currentTarget).get('staff'),
                  ).trim()
                  if (label && date === dateKey()) access.start(label)
                }}
              >
                <p>
                  {L(
                    'Staff can record sales and count cash. Recount before the next sale. Reloading ends staff mode.',
                    'कर्मचारी बिक्री और नकद गिनती दर्ज कर सकते हैं। अगली बिक्री से पहले फिर गिनें। रीलोड से कर्मचारी मोड बंद होगा।',
                  )}
                </p>
                <label>
                  {L('Shift label', 'शिफ्ट नाम')}
                  <input name="staff" maxLength={32} required />
                </label>
                <button className="primary">
                  {L('Start staff counter', 'कर्मचारी काउंटर खोलें')}
                </button>
              </form>
            )}
          </>
        )}
      </details>
    </section>
  )
}
