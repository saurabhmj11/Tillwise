import { local as L } from './GapReview'
import { ReadDocument } from './StockFile'
import { t } from './language'
import { useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  Check,
  FileUp,
  FileSpreadsheet,
  LockKeyhole,
} from 'lucide-react'
import type { Day, ReceiptCheck } from './ledger'
import {
  merchantCSV,
  compareForSave,
  inspectReceipts,
  parseCSV,
  sampleCSV,
  maxBytes,
  header,
} from './receipts'
import type { Payment } from './receipts'
import { money } from './money'

export function ReceiptReview({
  day,
  date,
  demo,
  onSave,
}: {
  day: Day
  date: string
  demo: boolean
  onSave: (next: Day, comparison: ReceiptCheck) => void
}) {
  const [payments, setPayments] = useState<Payment[]>()
  const [merchant, selectFormat] = useState(false)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [checked, setChecked] = useState(false)
  const review = payments ? inspectReceipts(day, payments) : undefined
  const candidate = review?.candidate
  function read(source: string, convert = merchant) {
    try {
      setPayments(convert ? merchantCSV(source, date) : parseCSV(source, date))
      setProblem('')
    } catch (err) {
      setProblem((err as Error).message)
    }
  }
  async function choose(file: File) {
    if (file.size > maxBytes) {
      setProblem('Choose a CSV up to 512 KB.')
      return
    }
    setBusy(true)
    try {
      read(await file.text())
    } catch {
      setProblem('Could not read this file. Choose another CSV.')
    } finally {
      setBusy(false)
    }
  }
  function apply(move: boolean) {
    if (!payments || !review) return
    try {
      const { next, comparison } = compareForSave(day, payments, move)
      onSave(next, comparison)
    } catch (err) {
      setProblem((err as Error).message)
    }
  }
  return (
    <div className="receiptReview">
      {!review ? (
        <>
          <p>
            {t('Compare your register with every completed UPI payment on')}{' '}
            <b>{date}</b>
            {L(
              '. Convert your payment app export to either format below. Use negative amounts for expenses in the four-column file.',
              '. भुगतान ऐप की फ़ाइल को नीचे दिए गए किसी एक प्रारूप में बदलें। चार कॉलम में खर्च ऋणात्मक लिखें।',
            )}
          </p>
          {demo && (
            <button
              className="primary"
              type="button"
              disabled={busy}
              onClick={() => read(sampleCSV(date), false)}
            >
              <FileSpreadsheet />
              {t('Try sample receipts')}
              <ArrowRight />
            </button>
          )}
          <label>
            {L('File format', 'फ़ाइल प्रारूप')}
            <select
              disabled={busy}
              value={merchant ? 'merchant' : 'simple'}
              onChange={(e) => {
                selectFormat(e.target.value === 'merchant')
                setProblem('')
              }}
            >
              <option value="simple">
                {L('Standard · 4 columns', 'सामान्य · 4 कॉलम')}
              </option>
              <option value="merchant">
                {L(
                  'With status and type · 6 columns',
                  'स्थिति व प्रकार · 6 कॉलम',
                )}
              </option>
            </select>
          </label>
          {window.tillwiseFiles ? (
            <ReadDocument
              label="Choose a CSV file"
              onRead={read}
              onError={setProblem}
            />
          ) : (
            <label className="upload">
              <FileUp />
              {t(busy ? 'Reading…' : 'Choose a CSV file')}
              <input
                type="file"
                accept=".csv,text/csv"
                disabled={busy}
                aria-label={t('Choose a CSV file')}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (file) void choose(file)
                }}
              />
            </label>
          )}
          {merchant ? (
            <div className="template">
              <b>{L('Any column order', 'किसी भी क्रम में')}</b>
              <pre>
                {'date,time,amount,reference,status,type\n' +
                  date +
                  ',10:35:40,50,A1,SUCCESS,CREDIT'}
              </pre>
              <p>
                {L(
                  'Only completed transactions. Positive amounts. Use CREDIT for money in, DEBIT or REFUND for money out. Seconds are dropped. Include all UPI movements.',
                  'केवल सफल लेनदेन। रकम धनात्मक रखें। आवक CREDIT और जावक DEBIT या REFUND। सेकंड हटेंगे। सभी UPI लेनदेन शामिल करें।',
                )}
              </p>
            </div>
          ) : (
            <div className="template">
              <b>{t('Required CSV format')}</b>
              <pre>
                {header +
                  '\n' +
                  date +
                  ',19:10,200.00,A1\n' +
                  date +
                  ',19:15,-50.00,A2'}
              </pre>
              <p>
                {t(
                  'One date, 24-hour time, rupees and a unique reference. Up to 5,000 rows and 512 KB. No quoted fields or thousands separators.',
                )}
              </p>
            </div>
          )}
          <span className="row muted">
            <LockKeyhole />
            {t('Processed here. Files and references are never saved.')}
          </span>
        </>
      ) : (
        <>
          <div className="spread">
            <b>
              {payments!.length} {t('UPI payments')}
            </b>
            <button
              type="button"
              className="link"
              onClick={() => {
                setPayments(undefined)
                setChecked(false)
                setProblem('')
              }}
            >
              {t('Start over')}
            </button>
          </div>
          <div className="comparison">
            <span>{t('Channel')}</span>
            <span>{t('Expected')}</span>
            <span>{t('Actual')}</span>
            <b>{t('Cash')}</b>
            <b>{day.cash === null ? '—' : money(review.before.cash)}</b>
            <b className={review.before.cashDiff ? 'short' : ''}>
              {t(day.cash === null ? 'Uncounted' : money(day.cash))}
            </b>
            <b>UPI</b>
            <b>{money(review.before.upi)}</b>
            <b className={review.before.upiDiff ? 'short' : ''}>
              {money(review.total)}
            </b>
          </div>
          {candidate ? (
            <>
              <div className="flag">
                <AlertCircle />
                <div>
                  <b>{t('Same total, different channels')}</b>
                  <p>
                    {money(Math.abs(review.before.cashDiff!))}{' '}
                    {t(
                      review.before.cashDiff! < 0
                        ? 'short in cash and over in UPI.'
                        : 'over in cash and short in UPI.',
                    )}{' '}
                    {review.pairs} {t('other UPI payments match.')}
                  </p>
                </div>
              </div>
              <div className="proposal">
                <div className="spread">
                  <b>{candidate.title}</b>
                  <b>{money(review.issues[0].amount)}</b>
                </div>
                <p>
                  {candidate.time} {t('· Cash → UPI')}
                </p>
                <p>
                  {t(
                    'One receipt matches this entry’s minute and amount. Moving it would balance both channels.',
                  )}
                </p>
              </div>
              <label className="row acknowledge">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => setChecked(e.target.checked)}
                />
                {t('I checked the receipt and confirmed this was paid by UPI.')}
              </label>
              <button
                type="button"
                className="primary"
                disabled={!checked}
                onClick={() => apply(true)}
              >
                {t('Move to UPI and save')} {money(review.total)}
                <Check />
              </button>
              <button
                type="button"
                className="link"
                onClick={() => apply(false)}
              >
                {t('Only save the UPI total')}
              </button>
            </>
          ) : (
            <>
              <b>
                {review.pairs} {t('matched ·')} {review.issues.length}{' '}
                {t('groups to review')}
              </b>
              {review.issues.length > 0 ? (
                <div className="unpaired">
                  {review.issues.map((i) => (
                    <div key={i.time + '/' + i.amount}>
                      <div className="spread">
                        <b>
                          {i.time} · {money(i.amount)}
                        </b>
                        <span>{t(i.reason)}</span>
                      </div>
                      <p>
                        {i.receipts} {t('in file ·')} {i.upi}{' '}
                        {t('in UPI ledger')}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p>
                  {t(
                    'Every payment pairs with a single UPI entry for the same minute and signed amount.',
                  )}
                </p>
              )}
              <p>
                {t(
                  'Check the full day is included before saving. The UPI count and comparison results will be saved without references. Entries stay unchanged.',
                )}
              </p>
              <button
                type="button"
                className="primary"
                onClick={() => apply(false)}
              >
                {t('Save UPI total')} {money(review.total)}
              </button>
            </>
          )}
        </>
      )}
      {problem && (
        <p role="alert" className="short">
          {t(problem)}
        </p>
      )}
    </div>
  )
}
