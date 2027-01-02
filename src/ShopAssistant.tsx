import { useEffect, useMemo, useState } from 'react'
import {
  Mic,
  ReceiptText,
  TrendingUp,
  Undo2,
  BookOpen,
  Star,
} from 'lucide-react'
import { ageing } from './khata'
import { lineTotal, quantity } from './inventory'
import { paymentLabel, local as L } from './GapReview'
import { language, t } from './language'
import { money } from './money'
import {
  type Book,
  type Channel,
  type Entry,
  freshDay,
  summarize,
  dateKey,
  paise,
} from './ledger'
import { trading } from './inventory'
import {
  accounts,
  records,
  basket,
  dues,
  paySupplier,
  invoice,
  interpret,
  post,
  insights,
  photoRows,
  refund,
  remaining,
  creditNote,
} from './counter'
import { downloadText } from './StockFile'

export function Counter({
  book,
  date,
  save,
}: {
  book: Book
  date: string
  save: (b: Book) => boolean
}) {
  const [tab, show] = useState(0),
    [query, type] = useState(''),
    [error, fail] = useState(''),
    [question, ask] = useState('')
  const [draft, review] = useState<{
    next: Book
    label: string
    entry?: Entry
  }>()
  const [supplier, name] = useState(''),
    [bill, number] = useState(''),
    [rows, fill] = useState(''),
    [payment, pay] = useState<Channel | 'credit'>('cash')
  const [request, send] = useState<{
    action: 'speech' | 'photo'
    input: string
  }>()
  const port = window.tillwiseFiles
  const day = book.days[date] ?? freshDay(),
    totals = summarize(day)
  const stock = useMemo(() => insights(book, date), [book, date])
  const customers = accounts(book).filter((c) => c.due > 0),
    bills = dues(book)
  const ledger = records(book)
  const gross = trading(book, date.slice(0, 7))
  const editable = !day.locked && date === dateKey()
  const tabs = [
    L('Ask or sell', 'पूछें या बेचें'),
    L('Supplier bill', 'सप्लायर बिल'),
    L('Stock plan', 'स्टॉक योजना'),
    L('Dues', 'बकाया'),
    L('Returns', 'वापसी'),
  ]
  const order = stock
    .filter((p) => p.order > 0 && date === dateKey())
    .sort((a, b) =>
      (a.history[0]?.supplier ?? '').localeCompare(
        b.history[0]?.supplier ?? '',
      ),
    )
  const list = order
    .map((p) =>
      [p.history[0]?.supplier ?? '—', p.name, p.order / 1000, t(p.unit)].join(
        ' · ',
      ),
    )
    .join('\n')
  const [customList, setList] = useState<string>()
  const summary = [
    date,
    t('Paid sales') + ' ' + money(totals.sales),
    t('Credit sales') + ' ' + money(totals.credit),
    t('Expenses') + ' ' + money(totals.expenses),
    L('Customer dues', 'ग्राहक बकाया') +
      ' ' +
      money(customers.reduce((n, c) => n + c.due, 0)),
    L('Supplier dues', 'सप्लायर बकाया') +
      ' ' +
      money(bills.reduce((n, c) => n + c.left, 0)),
  ].join('\n')
  useEffect(() => {
    if (!request || !port) return
    const { input, action } = request
    function receive(e: MessageEvent) {
      const msg = JSON.parse(e.data)
      if (msg.input !== input) return
      send(undefined)
      if (msg.error) fail(msg.error)
      if (msg.value) {
        if (action === 'speech') type(msg.value)
        else fill(photoRows(book, msg.value))
      }
    }
    port.addEventListener('message', receive)
    port.postMessage(
      JSON.stringify({ input, action, hindi: language === 'hi' }),
    )
    return () => port.removeEventListener('message', receive)
  }, [request, port])
  function test(fn: () => void) {
    fail('')
    ask('')
    try {
      fn()
    } catch (e) {
      fail((e as Error).message)
    }
  }
  function preview(next: Book) {
    if (!editable) throw Error('Open today to make changes.')
    const entry = next.days[date].entries.find(
      (e) => !day.entries.some((old) => old.id === e.id),
    )!
    review({ next, entry, label: entry.title })
  }
  function run() {
    const q = query.trim()
    if (!q)
      throw Error(
        'Use the examples below. Check product names and payment type.',
      )
    const hindiRestock = q.match(
      /^(.+?) के (\d+(?:\.\d{1,3})?) (?:पैकेट |किलो )?आए हैं$/,
    )
    const purchase = hindiRestock
      ? ['', hindiRestock[2], hindiRestock[1]]
      : q.match(/^(?:restock|खरीद) (\d+(?:\.\d{1,3})?) (.+)$/i)
    if (purchase) {
      const found = stock.filter(
        (p) =>
          p.name.toLowerCase() === purchase[2].toLowerCase() ||
          p.alias?.toLowerCase() === purchase[2].toLowerCase(),
      )
      if (found.length !== 1)
        throw Error('Check product details and selling price.')
      const p = found[0]
      fill(
        [
          p.name,
          p.unit,
          purchase[1],
          p.unitCost ? p.unitCost / 100 : '?',
          p.price / 100,
        ].join(' '),
      )
      show(1)
      return
    }
    if (!/\d|[०-९]/.test(q)) {
      if (/profit|margin|मुनाफ|कमाया/i.test(q))
        return ask(
          L(
            'Month gross profit on costed sales only',
            'महीने का सकल लाभ, केवल ज्ञात लागत पर',
          ) +
            ' · ' +
            money(gross.gross) +
            '\n' +
            L('Sales with cost', 'ज्ञात लागत की बिक्री') +
            ' ' +
            money(gross.covered) +
            ' / ' +
            money(gross.sales),
        )
      if (/due|owes|उधार|बाकी|udhar/i.test(q)) return show(3)
      if (/buy|stock|purchase|खरीद|स्टॉक/i.test(q)) return show(2)
      if (/sales|summary|today|बिक्री|आज|हिसाब/i.test(q)) return ask(summary)
    }
    preview(post(book, date, interpret(book, q)))
  }
  function launch(action: 'photo' | 'speech') {
    fail('')
    send({ action, input: crypto.randomUUID() })
  }
  function buttons() {
    return (
      <div className="counter-tabs">
        {tabs.map((title, i) => {
          const Icon = [Mic, ReceiptText, TrendingUp, BookOpen, Undo2][i]
          return (
            <button
              type="button"
              disabled={!!request}
              aria-pressed={tab === i}
              key={title}
              onClick={() => {
                show(i)
                fail('')
                ask('')
              }}
            >
              <Icon size={18} />
              {title}
            </button>
          )
        })}
      </div>
    )
  }
  const entry = draft?.entry
  const recent = new Map<string, Entry>()
  for (const { e } of ledger) {
    if (e.kind !== 'Sale' || !e.lines || e.returnOf) continue
    const k = JSON.stringify(e.lines.map((l) => [l.id, l.qty]))
    if (!recent.has(k)) recent.set(k, e)
    if (recent.size === 3) break
  }
  const flags = new Set(
    stock.filter(
      (p) =>
        p.expiring ||
        p.increase > 0 ||
        p.order > 0 ||
        (p.unitCost ?? 0) > p.price,
    ),
  )

  const returned = ledger.filter((r) => r.e.returnOf).map((r) => r.e)
  const [parts, setParts] = useState<Record<string, string>>({})
  return (
    <section className="shop-assistant">
      {draft ? (
        <>
          <b>{L('Review before saving', 'सहेजने से पहले जाँचें')}</b>
          <article>
            <strong>{draft.label}</strong>
            {entry && (
              <>
                <p>
                  {entry.returnOf
                    ? (entry.account ? t('Credit note') : t('Refund')) +
                      ' · ' +
                      paymentLabel(entry)
                    : entry.deferred
                      ? L(
                          'Supplier credit · no payment',
                          'सप्लायर उधार · अभी भुगतान नहीं',
                        )
                      : entry.kind === 'Credit sale'
                        ? t('Credit sale')
                        : t(entry.kind) +
                          ' · ' +
                          t(entry.channel === 'upi' ? 'UPI' : 'Cash')}{' '}
                  · {money(entry.amount)}
                </p>
                {entry.lines?.map((l) => (
                  <p key={l.id}>
                    {l.name} · {l.qty / 1000} {t(l.unit)} × {money(l.price)}
                    {entry.invoiceNo &&
                      ' → ' +
                        L('Sell', 'बिक्री') +
                        ' ' +
                        money(
                          draft.next.products!.find((p) => p.id === l.id)!
                            .price,
                        )}
                  </p>
                ))}
                {entry.returnOf && entry.lines && (
                  <p>
                    {entry.resell
                      ? L(
                          'Restore these units to stock',
                          'सभी इकाइयाँ स्टॉक में लौटाएँ',
                        )
                      : L('Damaged · no restock', 'खराब · स्टॉक में वापस नहीं')}
                  </p>
                )}
                {(entry.channel === 'upi' || !!entry.splitUpi) && (
                  <strong>
                    {L(
                      'Verify payment in the merchant app first. This entry does not transfer money.',
                      'पहले व्यापारी ऐप में भुगतान जाँचें। इससे पैसा ट्रांसफ़र नहीं होगा।',
                    )}
                  </strong>
                )}
              </>
            )}
          </article>
          <button
            className="primary"
            onClick={() =>
              test(() => {
                if (date !== dateKey())
                  throw Error('Open today to make changes.')
                save(draft.next)
              })
            }
          >
            {entry?.channel === 'upi' || entry?.splitUpi
              ? L('Verified · save record', 'जाँच लिया · सहेजें')
              : L('Confirm and save', 'पुष्टि करके सहेजें')}
          </button>
          <button
            onClick={() => {
              review(undefined)
              fail('')
            }}
          >
            {t('Back')}
          </button>
        </>
      ) : (
        <>
          {buttons()}
          {tab === 0 && flags.size > 0 && (
            <button className="outline" onClick={() => show(2)}>
              {L('Check stock, costs or expiry', 'स्टॉक, लागत या तारीख जाँचें')} ·{' '}
              {flags.size}
            </button>
          )}
          {!editable && <p>{t('Open today to make changes.')}</p>}
          {tab === 0 && (
            <>
              <label>
                {L('What happened?', 'क्या हुआ?')}
                <input
                  value={query}
                  maxLength={300}
                  placeholder={L(
                    '2 Tea and 1 Salt cash',
                    'दो चाय और एक नमक नकद',
                  )}
                  onChange={(e) => type(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') test(run)
                  }}
                />
              </label>
              <div className="counter-actions">
                {port && (
                  <button disabled={!!request} onClick={() => launch('speech')}>
                    <Mic />
                    {request
                      ? L('Starting…', 'शुरू हो रहा है…')
                      : L('Speak', 'बोलें')}
                  </button>
                )}
                <button className="primary" onClick={() => test(run)}>
                  {L('Review or ask', 'जाँचें या पूछें')}
                </button>
              </div>
              <small>
                {L(
                  'Try 50 cash, Ravi 200 credit, Ravi 50 paid or 150 expense. Use exact product names. Try restock 10 Tea.',
                  'जैसे 50 नकद, रवि को 200 उधार, रवि ने 50 वापस दिए या 150 खर्च। उत्पाद का सही नाम बोलें। जैसे खरीद 10 चाय।',
                )}
              </small>
              <div className="counter-actions">
                {[
                  L('Today’s sales', 'आज की बिक्री'),
                  L('Month profit', 'महीने का मुनाफा'),
                ].map((label, i) => (
                  <button
                    key={label}
                    onClick={() => {
                      type(label)
                      ask(
                        i
                          ? L(
                              'Gross profit on costed sales only',
                              'सिर्फ़ ज्ञात लागत पर सकल लाभ',
                            ) +
                              ' ' +
                              money(gross.gross) +
                              ' · ' +
                              money(gross.covered) +
                              ' / ' +
                              money(gross.sales)
                          : summary,
                      )
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {editable && !!recent.size && (
                <details>
                  <summary>
                    {L('Repeat a recent basket', 'पिछली बिक्री दोहराएँ')}
                  </summary>
                  <p>
                    {L(
                      'Cash sale at current prices. Check before saving.',
                      'आज की कीमत पर नकद बिक्री। सहेजने से पहले जाँचें।',
                    )}
                  </p>
                  {[...recent.values()].map((e) => (
                    <button
                      key={e.id}
                      className="outline"
                      onClick={() =>
                        test(() => {
                          const lines = e.lines!.map((l) => {
                            const p = stock.find((x) => x.id === l.id)!
                            return {
                              ...l,
                              name: p.name,
                              unitCost: p.unitCost,
                              price: p.price,
                            }
                          })
                          preview(post(book, date, basket(lines, 'cash')))
                        })
                      }
                    >
                      {e
                        .lines!.map(
                          (l) =>
                            l.name + ' × ' + l.qty / 1000 + ' ' + t(l.unit),
                        )
                        .join(' · ')}
                    </button>
                  ))}
                </details>
              )}
              {question && <article role="status">{question}</article>}
              <button
                className="outline"
                onClick={() => downloadText('Day-' + date + '.txt', summary)}
              >
                {L('Download daily summary', 'आज का सार डाउनलोड करें')}
              </button>
              {editable && (
                <>
                  <b>
                    {L(
                      'Quick cash · tap to review',
                      'नकद बिक्री · जाँचने के लिए दबाएँ',
                    )}
                  </b>
                  {stock
                    .filter((p) => p.left >= (p.quickQty ?? 1000))
                    .sort(
                      (a, b) =>
                        Number(!!book.favourites?.includes(b.id)) -
                          Number(!!book.favourites?.includes(a.id)) ||
                        b.sold - a.sold,
                    )
                    .map((p) => (
                      <div key={p.id} className="counter-actions">
                        <button
                          aria-label={L('Favourite ', 'पसंदीदा ') + p.name}
                          aria-pressed={
                            book.favourites?.includes(p.id) ?? false
                          }
                          onClick={() =>
                            test(() => {
                              const fav = book.favourites ?? []
                              save({
                                ...book,
                                favourites: fav.includes(p.id)
                                  ? fav.filter((id) => id !== p.id)
                                  : [p.id, ...fav],
                              })
                            })
                          }
                        >
                          <Star />
                        </button>
                        <button
                          onClick={() =>
                            test(() =>
                              preview(
                                post(
                                  book,
                                  date,
                                  basket(
                                    [
                                      {
                                        id: p.id,
                                        name: p.name,
                                        unit: p.unit,
                                        qty: p.quickQty ?? 1000,
                                        unitCost: p.unitCost,
                                        price: p.price,
                                      },
                                    ],
                                    'cash',
                                  ),
                                ),
                              ),
                            )
                          }
                        >
                          {p.name} · {(p.quickQty ?? 1000) / 1000} {t(p.unit)} ·{' '}
                          {money(lineTotal({ ...p, qty: p.quickQty ?? 1000 }))}
                        </button>
                      </div>
                    ))}
                </>
              )}
            </>
          )}
          {tab === 1 && (
            <>
              {port && (
                <button
                  className="outline"
                  disabled={!!request}
                  onClick={() => launch('photo')}
                >
                  {request
                    ? L('Reading…', 'पढ़ रहे हैं…')
                    : L('Read bill photo', 'बिल की फ़ोटो पढ़ें')}
                </button>
              )}
              <p>
                {L(
                  'Check each row. Remove headings and totals. Use the final unit cost including any charges. Saving updates the catalogue and stock.',
                  'हर पंक्ति जाँचें। शीर्षक और कुल हटाएँ। शुल्क सहित प्रति इकाई लागत लिखें। सहेजने पर दाम और स्टॉक बदलेंगे।',
                )}
              </p>
              <label>
                {L('Supplier', 'सप्लायर')}
                <input
                  maxLength={40}
                  value={supplier}
                  onChange={(e) => name(e.target.value)}
                />
              </label>
              <label>
                {L('Invoice number', 'बिल नंबर')}
                <input
                  maxLength={40}
                  value={bill}
                  onChange={(e) => number(e.target.value)}
                />
              </label>
              <label>
                {L(
                  'Product · unit · quantity · cost · selling price',
                  'उत्पाद · इकाई · मात्रा · लागत · बिक्री दर',
                )}
                <textarea
                  rows={5}
                  value={rows}
                  onChange={(e) => fill(e.target.value)}
                  placeholder={'Tea pack 10 15 21\nSalt kg 5 12.50 18.50'}
                />
              </label>
              <small>pc · pack · kg · L</small>
              <label>
                {t('Payment')}
                <select
                  value={payment}
                  onChange={(e) => pay(e.target.value as typeof payment)}
                >
                  <option value="cash">{t('Cash')}</option>
                  <option value="upi">UPI</option>
                  <option value="credit">
                    {L('Pay later', 'बाद में भुगतान')}
                  </option>
                </select>
              </label>
              <button
                disabled={!editable || !!request}
                className="primary"
                onClick={() =>
                  test(() =>
                    preview(invoice(book, date, supplier, rows, payment, bill)),
                  )
                }
              >
                {L('Review purchase', 'खरीद जाँचें')}
              </button>
            </>
          )}
          {tab === 2 && (
            <>
              <p>
                {L(
                  'Three-day shopping list using up to 14 days of recorded sales. At least three selling days needed for forecasts. Check shelf stock and expiry before ordering.',
                  '14 दिनों तक की बिक्री से तीन दिन की सूची। अनुमान के लिए कम से कम तीन बिक्री दिन चाहिए। खरीद से पहले स्टॉक और तारीख जाँचें।',
                )}
              </p>
              {!!stock.length && (
                <strong>
                  {L('Sales with items', 'वस्तु वाली बिक्री')} ·{' '}
                  {stock[0].coverage}%
                </strong>
              )}
              <small>
                {L(
                  'Orders need all sales itemised, three selling days and no count older than 14 days. Check uncounted items first.',
                  'सभी बिक्री में वस्तुएँ, तीन बिक्री दिन और 14 दिन से पुरानी गिनती नहीं होनी चाहिए। बिना गिने सामान पहले जाँचें।',
                )}
              </small>
              {list && (
                <article>
                  <label>
                    {L('Edit order draft', 'ऑर्डर का मसौदा बदलें')}
                    <textarea
                      value={customList ?? list}
                      onChange={(e) => setList(e.target.value)}
                    />
                  </label>
                  <button
                    disabled={!(customList ?? list).trim()}
                    onClick={() =>
                      downloadText('Order-' + date + '.txt', customList ?? list)
                    }
                  >
                    {L('Save order draft', 'ऑर्डर का मसौदा सहेजें')}
                  </button>
                </article>
              )}
              {!stock.length && (
                <p>
                  {L('Add your first supplier bill.', 'पहला सप्लायर बिल जोड़ें।')}
                </p>
              )}
              {[...stock]
                .sort((a, b) => Number(flags.has(b)) - Number(flags.has(a)))
                .map((p) => (
                  <article key={p.id}>
                    <strong>
                      {p.name} · {p.left / 1000} {t(p.unit)}
                    </strong>
                    <p>
                      {L('Last count', 'पिछली गिनती')} · {p.countedOn ?? '—'}
                      <br />
                      {p.days === null
                        ? L('No reliable forecast', 'अनुमान उपलब्ध नहीं')
                        : p.days + L(' selling days left', ' बिक्री दिन बाकी')}
                    </p>
                    {p.unitCost != null && (
                      <p>
                        {L('Margin per unit', 'प्रति इकाई लाभ')} ·{' '}
                        {money(p.price - p.unitCost)}
                      </p>
                    )}
                    {p.increase > 0 && (
                      <b>
                        {L('Cost increased by', 'लागत बढ़ी')} {money(p.increase)}
                      </b>
                    )}
                    {p.history.slice(0, 3).map((h, i) => (
                      <p key={i}>
                        {h.date} · {h.supplier} · {money(h.cost)}
                      </p>
                    ))}
                    {p.expiring && (
                      <strong className="short">
                        {L('Check expiry now', 'समाप्ति तारीख जाँचें')} · {p.expiry}
                      </strong>
                    )}
                    <label>
                      {L('Earliest expiry · manual', 'सबसे पहले समाप्ति · मैनुअल')}
                      <input
                        type="date"
                        defaultValue={p.expiry}
                        disabled={!editable}
                        onChange={(e) => {
                          const expiry = e.target.value || undefined
                          review({
                            next: {
                              ...book,
                              products: book.products!.map((item) =>
                                item.id === p.id ? { ...item, expiry } : item,
                              ),
                            },
                            label: p.name + ' · ' + (expiry ?? '—'),
                          })
                        }}
                      />
                    </label>
                  </article>
                ))}
            </>
          )}
          {tab === 3 && (
            <>
              <b>{L('Supplier balances', 'सप्लायर बकाया')}</b>
              {!bills.length && <p>{L('Nothing due', 'बकाया नहीं')}</p>}
              {bills.map(({ e, left, date: d }) => (
                <form
                  key={e.id}
                  onSubmit={(ev) => {
                    ev.preventDefault()
                    const f = new FormData(ev.currentTarget)
                    test(() =>
                      preview(
                        paySupplier(
                          book,
                          date,
                          e.id,
                          paise(String(f.get('paid'))),
                          f.get('method') === 'upi' ? 'upi' : 'cash',
                        ),
                      ),
                    )
                  }}
                >
                  <b>
                    {e.title} · {money(left)}
                  </b>
                  <small>{d}</small>
                  <label>
                    {L('Paid now', 'अभी भुगतान')}
                    <input name="paid" inputMode="decimal" required />
                  </label>
                  <select aria-label={t('Payment')} name="method">
                    <option value="cash">{t('Cash')}</option>
                    <option value="upi">UPI</option>
                  </select>
                  <button className="primary" disabled={!editable}>
                    {L('Review payment', 'भुगतान जाँचें')}
                  </button>
                </form>
              ))}
              <b>{L('Customer dues', 'ग्राहक बकाया')}</b>
              {!customers.length && <p>{L('Nothing due', 'बकाया नहीं')}</p>}
              {customers.map((c) => (
                <article key={c.label}>
                  <strong>
                    {c.label} · {money(c.due)}
                  </strong>
                  {Object.entries(ageing(c, dateKey())).map(
                    ([k, v], i) =>
                      v > 0 && (
                        <p key={k}>
                          {
                            [
                              L('No due date', 'तारीख नहीं'),
                              L('Current', 'समय बाकी'),
                              L('1–30 days overdue', '1–30 दिन देर'),
                              L('Over 30 days overdue', '30 दिन से अधिक देर'),
                            ][i]
                          }{' '}
                          · {money(v)}
                        </p>
                      ),
                  )}
                  <label>
                    {L(
                      'Reminder draft · review and copy',
                      'याद दिलाने का मसौदा · जाँचें और कॉपी करें',
                    )}
                    <textarea
                      readOnly
                      value={L(
                        'Hello ' +
                          c.label +
                          ', our records show ' +
                          money(c.due) +
                          ' due. Please check and let us know if already paid.',
                        'नमस्ते ' +
                          c.label +
                          ', हमारे हिसाब से ' +
                          money(c.due) +
                          ' बाकी हैं। यदि भुगतान हो गया है तो कृपया बताएँ।',
                      )}
                    />
                  </label>
                </article>
              ))}
            </>
          )}
          {tab === 4 && (
            <>
              <p>
                {L(
                  'Enter quantities to return. Credit reduces dues. For split bills refund cash first, then UPI. Check the preview and refund separately.',
                  'वापसी की मात्रा लिखें। उधार घटेगा। मिश्रित बिल में पहले नकद फिर UPI लौटाएँ। जाँचकर भुगतान अलग से करें।',
                )}
              </p>
              {ledger
                .filter(
                  ({ e, date: d }) =>
                    e.kind === 'Credit sale' &&
                    e.account &&
                    !e.lines &&
                    d <= date,
                )
                .map(({ e, date: d }) => {
                  const left =
                    e.amount -
                    returned.reduce(
                      (n, r) => n + (r.returnOf === e.id ? r.amount : 0),
                      0,
                    )
                  if (left <= 0) return null
                  return (
                    <form
                      key={e.id}
                      onSubmit={(ev) => {
                        ev.preventDefault()
                        const raw = String(
                          new FormData(ev.currentTarget).get('credit'),
                        )
                        test(() =>
                          preview(creditNote(book, date, e, paise(raw))),
                        )
                      }}
                    >
                      <b>
                        {e.account} · {d} · {e.time} · {money(e.amount)}
                      </b>
                      <label>
                        {L('Credit note (₹)', 'उधार वापसी (₹)')}
                        <input inputMode="decimal" name="credit" required />
                      </label>
                      <small>
                        {L(
                          'Reduces unpaid credit only. No stock or cash change.',
                          'सिर्फ़ बकाया घटेगा। स्टॉक और नकद नहीं बदलेंगे।',
                        )}
                      </small>
                      <button disabled={!editable} className="outline">
                        {L('Review credit note', 'उधार वापसी जाँचें')}
                      </button>
                    </form>
                  )
                })}
              {ledger
                .filter(
                  (r) =>
                    (r.e.kind === 'Sale' ||
                      (r.e.kind === 'Credit sale' && r.e.account)) &&
                    r.e.lines &&
                    remaining(r.e, returned).lines.length > 0 &&
                    r.date <= date,
                )
                .map(({ e, date: d }) => (
                  <article key={e.id}>
                    <strong>
                      {e.title} · {money(e.amount)}
                    </strong>
                    <p>
                      {d} · {e.time} · {paymentLabel(e)}
                    </p>
                    {remaining(e, returned).lines.map((l) => (
                      <label key={l.id}>
                        {l.name} · {t(l.unit)}
                        <input
                          inputMode="decimal"
                          value={parts[e.id + ':' + l.id] ?? l.qty / 1000}
                          onChange={(ev) =>
                            setParts({
                              ...parts,
                              [e.id + ':' + l.id]: ev.target.value,
                            })
                          }
                        />
                      </label>
                    ))}
                    {[true, false].map((resell) => (
                      <button
                        key={String(resell)}
                        disabled={!editable}
                        onClick={() =>
                          test(() =>
                            preview(
                              refund(
                                book,
                                date,
                                e.id,
                                resell,
                                Object.fromEntries(
                                  remaining(e, returned).lines.map((l) => [
                                    l.id,
                                    quantity(
                                      parts[e.id + ':' + l.id] ??
                                        String(l.qty / 1000),
                                      l.unit,
                                    ),
                                  ]),
                                ),
                              ),
                            ),
                          )
                        }
                      >
                        {resell
                          ? L('Return to stock', 'स्टॉक में वापस')
                          : L('Damaged · no restock', 'खराब · स्टॉक में वापस नहीं')}
                      </button>
                    ))}
                  </article>
                ))}
            </>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="short">
          {t(error)}
        </p>
      )}
    </section>
  )
}
