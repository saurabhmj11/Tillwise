import { useState } from 'react'
import { checks, type Rule } from './gaps'
import { language, t } from './language'
import { money } from './money'
import { paise, summarize, type Entry, type Day } from './ledger'

export const local = (en: string, hi: string) => (language === 'hi' ? hi : en)
function prompts(): Record<Rule, string> {
  return {
    opening: local(
      'Check opening cash. Yesterday’s count differed. Was any money moved overnight?',
      'शुरुआती नकद जाँचें। कल की गिनती अलग थी। क्या रात को पैसे निकाले या जोड़े थे?',
    ),
    toUpi: local(
      'Cash sale, possible UPI receipt. Check this time in your merchant app.',
      'नकद लिखी बिक्री का भुगतान UPI से हो सकता है। अपने व्यापारी ऐप में रसीद का समय देखें।',
    ),
    toCash: local(
      'No matching receipt in this file. Check whether this UPI sale was paid in cash.',
      'फ़ाइल में रसीद नहीं मिली। जाँचें कि इस UPI बिक्री के पैसे नकद मिले थे या नहीं।',
    ),
    receipts: local(
      'Check unmatched or ambiguous records against your merchant app. Look for missing sales, repayments and pending payments.',
      'अपने व्यापारी ऐप से अधूरी या अस्पष्ट रसीदें मिलाएँ। छूटी बिक्री, उधार वसूली और लंबित भुगतान जाँचें।',
    ),
    changed: local(
      'A change moved expected cash by this gap. Check the original record.',
      'एक बदलाव से उतना ही अंतर आया। पुरानी एंट्री जाँचें।',
    ),
    duplicate: local(
      'Same amount within 10 minutes. Were these separate transactions?',
      '10 मिनट में एक जैसी रकम। क्या ये अलग-अलग लेनदेन थे?',
    ),
    amount: local(
      'Check the payment type, credit or cancellation.',
      'भुगतान का तरीका, उधार या रद्द हुई बिक्री जाँचें।',
    ),
    direction: local(
      'Check the direction. Did cash come in or go out?',
      'नकद आया था या गया था? जाँचें।',
    ),
    zero: local(
      'Read the original amount again. Check for an extra or missing zero.',
      'मूल रकम फिर पढ़ें। एक शून्य कम या ज़्यादा हो सकता है।',
    ),
    swap: local(
      'Read the original amount again. Two neighbouring digits may be reversed.',
      'मूल रकम फिर पढ़ें। पास के दो अंक उलट सकते हैं।',
    ),
    missingOut: local(
      'No exact entry fits. Check for a missing expense, withdrawal or extra change given.',
      'कोई एंट्री ठीक नहीं मिलती। छूटा खर्च, निकासी या ज़्यादा लौटाए पैसे जाँचें।',
    ),
    missingIn: local(
      'No exact entry fits. Check for a missing sale, repayment or added cash.',
      'कोई एंट्री ठीक नहीं मिलती। छूटी बिक्री, वसूली या जोड़ा नकद जाँचें।',
    ),
  }
}
export function paymentLabel(e: Entry) {
  if (e.deferred) return '—'
  if (e.kind === 'Credit sale' || (e.returnOf && e.account)) return t('Khata')
  if (e.splitUpi)
    return (
      t('Cash') +
      ' ' +
      money(e.amount - e.splitUpi) +
      ' + UPI ' +
      money(e.splitUpi)
    )
  return t(e.channel === 'cash' ? 'Cash' : 'UPI')
}
function describe(e: Entry) {
  return [
    e.time,
    t(e.returnOf ? 'Refund' : e.deferred ? 'Supplier credit' : e.kind),
    paymentLabel(e),
    money(e.amount),
    e.title,
    e.account,
  ]
    .filter(Boolean)
    .join(' · ')
}
export function historyLines(day: Day) {
  return (day.history ?? []).map((h) =>
    [
      h.at,
      t(h.reason),
      h.opening
        ? h.opening.map(money).join(' → ')
        : describe(h.before!) +
          ' → ' +
          (h.after ? describe(h.after) : local('Deleted', 'हटाया गया')),
    ].join(' | '),
  )
}
export function History({ day, expanded }: { day: Day; expanded?: boolean }) {
  if (!day.history?.length) return null
  return (
    <details className="change-log" open={expanded}>
      <summary>
        {local('Edit history', 'बदलाव का इतिहास')} · {day.history.length}
      </summary>
      {historyLines(day)
        .reverse()
        .map((line, i) => (
          <p key={i}>{line}</p>
        ))}
    </details>
  )
}

export function GapReview({
  day,
  previous,
  limit = 0,
  open,
  edit,
  list,
  recount,
}: {
  day: Day
  previous?: number
  limit?: number
  open: (title: string) => void
  edit: (e: Entry) => void
  list: () => void
  recount: (amount: number) => void
}) {
  const { cashDiff: g, upiDiff: u } = summarize(day)
  const [counted, setCounted] = useState(false)
  const [value, setValue] = useState('')
  const [error, fail] = useState('')
  const [hidden, hide] = useState<Rule[]>([])
  const quiet = !!g && Math.abs(g) < limit
  const cards = checks(day, previous, limit).filter(
    (c) => !hidden.includes(c.rule),
  )
  const message = prompts()
  function checkCount() {
    try {
      const amount = paise(value.trim())
      if (amount !== day.cash) recount(amount)
      else setCounted(true)
    } catch (e) {
      fail(t((e as Error).message))
    }
  }
  if (g && !counted && !quiet)
    return (
      <div className="gap-guide">
        <b>{local('Count cash once more', 'नकद फिर गिनें')}</b>
        <p>
          {local(
            'Separate stuck or folded notes. Enter the full drawer count again.',
            'चिपके या मुड़े नोट अलग करें। गल्ले की पूरी रकम फिर भरें।',
          )}
        </p>
        <label>
          {local('Recount (₹)', 'दोबारा गिनती (₹)')}
          <input
            inputMode="decimal"
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              fail('')
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                checkCount()
              }
            }}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button
          type="button"
          className="primary"
          disabled={!value.trim()}
          onClick={checkCount}
        >
          {local('Use recount', 'नई गिनती रखें')}
        </button>
        <button type="button" onClick={() => open('Close day')}>
          {local('Continue to close', 'दिन बंद करें')}
        </button>
      </div>
    )
  return (
    <div className="gap-guide">
      {!!g && (
        <strong className="gap-figure">
          {t('Cash')} · {money(Math.abs(g))} {t(g < 0 ? 'short' : 'over')}
        </strong>
      )}
      {!!u && (
        <b>
          UPI · {money(Math.abs(u))} {t(u < 0 ? 'short' : 'over')}
        </b>
      )}
      {quiet && (
        <p>
          {local(
            'Below your hint limit. The full gap stays in the report.',
            'सुझाव की सीमा से कम। पूरा अंतर रिपोर्ट में रहेगा।',
          )}
        </p>
      )}
      {!!g && !day.entries.length && (
        <p>
          {local(
            'No current transactions. A count alone cannot explain a gap.',
            'आज कोई लेनदेन नहीं है। सिर्फ़ गिनती से अंतर का कारण पता नहीं चलता।',
          )}
        </p>
      )}
      {!!cards.length && (
        <p>
          {local(
            'Possible checks only. Verify each one before editing.',
            'ये सिर्फ़ संभावनाएँ हैं। बदलाव से पहले पुष्टि करें।',
          )}
        </p>
      )}
      {cards.map((c) => {
        const row = day.entries.find((e) => e.id === c.id)
        const inspect = () => {
          if (c.rule === 'opening') open('Opening cash')
          else if (c.rule === 'receipts') open('Receipt discrepancies')
          else if (c.rule === 'changed') open('Edit history')
          else if (row) edit(row)
          else list()
        }
        return (
          <section className="gap-card" key={c.rule}>
            <b>
              {c.count > 1
                ? c.count + ' ' + local('possible matches', 'संभावित मिलान')
                : row
                  ? t(row.kind) + ' · ' + row.time
                  : c.rule === 'opening'
                    ? local('Previous count', 'पिछली गिनती')
                    : local('Check', 'जाँचें')}
              {c.amount != null && ' · ' + money(c.amount)}
              {c.receiptTime && ' · UPI ' + c.receiptTime}
            </b>
            <p>{message[c.rule]}</p>
            <div>
              <button type="button" className="primary" onClick={inspect}>
                {local('Yes, review', 'हाँ, जाँचें')}
              </button>
              <button type="button" onClick={() => hide([...hidden, c.rule])}>
                {local('No', 'नहीं')}
              </button>
              <button type="button" onClick={() => open('')}>
                {local('Later', 'बाद में')}
              </button>
            </div>
          </section>
        )
      })}
      {!!cards.length && (
        <button type="button" onClick={() => open('Close day')}>
          {local('None of these', 'इनमें से कोई नहीं')}
        </button>
      )}
      <button
        type="button"
        className="outline"
        onClick={() => open('Check UPI')}
      >
        {t('Check UPI')}
      </button>
      <button type="button" onClick={list}>
        {t('Check transactions')}
      </button>
      <button type="button" onClick={() => open('Close day')}>
        {local('Continue to close', 'दिन बंद करें')}
      </button>
    </div>
  )
}
