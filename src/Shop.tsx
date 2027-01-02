import { OpeningFile } from './StockFile'
import { local as L } from './GapReview'
import { t } from './language'
import { useMemo, useState } from 'react'
import {
  Package,
  Plus,
  ChevronRight,
  ShoppingBasket,
  ArrowLeft,
} from 'lucide-react'
import { dateKey, paise, type Book } from './ledger'
import {
  balance,
  barcodeKey,
  quantity,
  lineTotal,
  units,
  type Product,
  type Line,
} from './inventory'
import { postStock } from './stock'
import { money, amountText } from './money'
import './shop.css'
import { Scanner } from './Scanner'

export function StockBar({
  book,
  sell,
  manage,
  canSell,
}: {
  book: Book
  sell: () => void
  manage: () => void
  canSell: boolean
}) {
  const list = balance(book),
    low = list.filter((p) => p.left <= p.low).length
  return (
    <div className="stockbar">
      <button onClick={manage}>
        <Package />
        <span>
          {t('Stock')}
          <small>
            {list.length
              ? list.length + ' ' + t('products')
              : t('Add products')}
            {low > 0 && (
              <em>
                {' '}
                · {low} {t('low')}
              </em>
            )}
          </small>
        </span>
        <ChevronRight />
      </button>
      {canSell && list.length > 0 && (
        <button className="primary" onClick={sell}>
          <ShoppingBasket />
          {t('Sell items')}
        </button>
      )}
    </div>
  )
}
type Mode = 'Stock' | 'Sell items' | 'Product' | 'Restock' | 'Checkout'
export function Shop({
  book,
  date,
  start,
  staff = false,
  paymentAmount,
  save,
}: {
  book: Book
  date: string
  start: 'Stock' | 'Sell items'
  staff?: boolean
  paymentAmount?: number
  save: (b: Book, msg: string) => void
}) {
  const [mode, setMode] = useState<Mode>(start)
  const [selected, pick] = useState<Product>()
  const [query, search] = useState('')
  const [code, setCode] = useState('')
  const [low, filter] = useState(false)
  const [cart, setCart] = useState<Record<string, string>>({})
  const [error, fail] = useState('')
  const [payment, pay] = useState(paymentAmount ? 'UPI' : 'Cash')
  const [confirmed, confirm] = useState(false)
  const [share, setShare] = useState('')
  const [tender, setTender] = useState('')
  const [purchase, setPurchase] = useState({ qty: '', cost: '' })
  let purchaseTotal = ''
  if (mode === 'Restock' && selected && purchase.qty && purchase.cost) {
    try {
      purchaseTotal = money(
        lineTotal({
          ...selected,
          qty: quantity(purchase.qty, selected.unit),
          price: paise(purchase.cost),
        }),
      )
    } catch {
      purchaseTotal = 'Check price and quantity'
    }
  }
  const products = useMemo(() => balance(book), [book])
  const sale = mode === 'Sell items',
    buy = mode === 'Restock',
    edit = mode === 'Product'
  const allowed = !book.days[date]?.locked && date === dateKey()
  function go(next: Mode, p?: Product) {
    setCode(p?.barcode ?? '')
    setTender('')
    setShare('')
    setPurchase({ qty: '', cost: '' })
    pick(p)
    setMode(next)
    fail('')
    search('')
    filter(false)
    confirm(false)
    pay(paymentAmount ? 'UPI' : 'Cash')
  }
  const basket: Line[] = []
  let invalid = '',
    total = 0
  for (const { id, name, unit, price, left, unitCost } of products) {
    if (!Object.hasOwn(cart, id) || !cart[id]) continue
    try {
      const qty = quantity(cart[id], unit)
      if (!qty) continue
      if (qty > left)
        throw Error('Only ' + left / 1000 + ' ' + unit + ' in stock.')
      const l = { id, name, unit, price, qty, unitCost }
      total += lineTotal(l)
      basket.push(l)
    } catch (err) {
      invalid = name + ' · ' + t((err as Error).message)
      break
    }
  }
  let change: number | null = null
  if (mode === 'Checkout' && payment === 'Cash' && tender.trim()) {
    try {
      change = paise(tender) - total
    } catch {
      change = NaN
    }
  }
  let upiShare = 0
  if (payment === 'Split') {
    try {
      upiShare = paise(share)
    } catch {
      upiShare = 0
    }
  }
  const invalidShare =
    payment === 'Split' && (upiShare <= 0 || upiShare >= total)
  const short = change !== null && (!Number.isFinite(change) || change < 0)
  const exact = products.find(
    (p) =>
      p.barcode &&
      /^([0-9]{8}|[0-9]{12,14})$/.test(query.trim()) &&
      barcodeKey(p.barcode) === query.trim().padStart(14, '0'),
  )
  const visible = products.filter(
    (p) =>
      (!low || p.left <= p.low) &&
      (exact
        ? exact.id === p.id
        : p.name.toLowerCase().includes(query.toLowerCase().trim()) ||
          p.alias?.toLowerCase().includes(query.toLowerCase().trim()) ||
          p.barcode?.includes(query.trim())),
  )
  return (
    <form
      className="shop"
      key={mode}
      onSubmit={(e) => {
        e.preventDefault()
        const fields = new FormData(e.currentTarget)
        const get = (name: string) => String(fields.get(name) ?? '').trim()
        try {
          if (!allowed || date !== dateKey())
            throw Error('Open today to make changes.')
          if (edit) {
            const unit = selected?.unit ?? (get('unit') as Product['unit'])
            const name = get('product')
            if (
              !name ||
              products.some(
                (p) =>
                  p.id !== selected?.id &&
                  p.name.toLowerCase() === name.toLowerCase(),
              )
            )
              throw Error('Use a unique product name.')
            const item = {
              alias: get('alias') || undefined,
              quickQty: get('quickQty')
                ? quantity(get('quickQty'), unit)
                : undefined,
              countedOn: get('count') || !selected ? date : selected.countedOn,
              expiry: selected?.expiry,
              since: selected ? selected.since : date.slice(0, 7),
              openingRates: selected?.openingRates,
              barcode: get('barcode') || undefined,
              id: selected?.id ?? crypto.randomUUID(),
              unit,
              name,
              price: paise(get('price')),
              unitCost: get('unitCost') ? paise(get('unitCost')) : undefined,
              opening: selected?.opening ?? quantity(get('opening'), unit),
              low: quantity(get('low'), unit),
            }
            const next = {
              ...book,
              products: selected
                ? book.products!.map((p) => (p.id === selected.id ? item : p))
                : [...(book.products ?? []), item],
            }
            if (selected && get('count')) {
              const left = products.find((p) => p.id === selected.id)!.left
              const delta = quantity(get('count'), unit) - left
              if (delta && !get('reason'))
                throw Error('Explain why the quantity changed.')
              if (delta)
                next.adjustments = [
                  {
                    id: selected.id,
                    delta,
                    reason: get('reason'),
                    at: new Date().toISOString(),
                  },
                  ...(book.adjustments ?? []),
                ]
            }
            balance(next)
            save(next, name + ' ' + t('saved'))
            return
          }
          if (!buy && mode !== 'Checkout') return
          if (short) throw Error('Check cash received.')
          if (invalidShare) throw Error('Check payment or due date.')
          if ((payment === 'UPI' || payment === 'Split') && !confirmed)
            throw Error('Confirm the payment in your UPI app first.')
          const lines = buy
            ? [
                {
                  id: selected!.id,
                  name: selected!.name,
                  unit: selected!.unit,
                  qty: quantity(get('qty'), selected!.unit),
                  price: paise(get('cost')),
                },
              ]
            : basket
          if (!lines.length || invalid) throw Error(invalid || 'Add a product.')
          const next = postStock(
            book,
            date,
            lines,
            buy ? 'Expense' : payment === 'Credit' ? 'Credit sale' : 'Sale',
            payment === 'UPI' ? 'upi' : 'cash',
            get('note'),
            payment === 'Split' ? upiShare : undefined,
            get('dueOn') || undefined,
          )
          save(
            next,
            t(buy ? 'Purchase' : payment + ' sale') +
              ' · ' +
              money(buy ? lineTotal(lines[0]) : total) +
              ' ' +
              t('saved'),
          )
        } catch (err) {
          fail((err as Error).message)
        }
      }}
    >
      <div className="shopmeta">
        {edit || buy || mode === 'Checkout' ? (
          <button
            type="button"
            onClick={() => go(mode === 'Checkout' ? 'Sell items' : 'Stock')}
          >
            <ArrowLeft />
            {t('Back')}
          </button>
        ) : (
          <b>{book.name}</b>
        )}
        <span>{date}</span>
      </div>
      {(sale || mode === 'Stock') && (
        <>
          {mode === 'Stock' &&
            (!allowed ? (
              <p>
                {t(
                  'Current stock. Select today and open the day to make changes.',
                )}
              </p>
            ) : (
              <button
                type="button"
                className="outline"
                onClick={() => go('Product')}
              >
                <Plus />
                {t('Add product')}
              </button>
            ))}
          {mode === 'Stock' && allowed && (
            <OpeningFile book={book} date={date} save={save} />
          )}
          {products.length > 0 ? (
            <div className="findstock">
              <input
                type="search"
                aria-label={t('Find product')}
                placeholder={t('Name or barcode')}
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              {!sale && (
                <button
                  type="button"
                  aria-pressed={low}
                  onClick={() => filter(!low)}
                >
                  {t('Low stock')}
                </button>
              )}
            </div>
          ) : (
            <p>
              {t(
                'Add what is on your shelves now. Opening stock does not change your cash balance.',
              )}
            </p>
          )}
          {products.length > 0 && (
            <Scanner
              onRead={(value) => {
                search(value)
                filter(false)
              }}
            />
          )}
          <div className="stocklist">
            {visible.map((p) => {
              const status =
                p.left === 0 ? 'Sold out' : p.left <= p.low ? 'Low stock' : ''
              return (
                <div key={p.id} className="stockitem">
                  <div>
                    <strong>{p.name}</strong>
                    {p.barcode && <small>{p.barcode}</small>}
                    <small>
                      {money(p.price)} / {t(p.unit)} · {p.left / 1000}{' '}
                      {t(p.unit)} {t('left')}
                    </small>
                    {status && <em>{t(status)}</em>}
                  </div>
                  {sale ? (
                    <input
                      aria-label={t('Quantity of') + ' ' + p.name}
                      inputMode={
                        p.unit === 'kg' || p.unit === 'L'
                          ? 'decimal'
                          : 'numeric'
                      }
                      placeholder="0"
                      disabled={!p.left}
                      value={Object.hasOwn(cart, p.id) ? cart[p.id] : ''}
                      onChange={(e) =>
                        setCart({ ...cart, [p.id]: e.target.value })
                      }
                    />
                  ) : (
                    allowed && (
                      <div className="stockbuttons">
                        <button
                          type="button"
                          aria-label={t('Edit') + ' ' + p.name}
                          onClick={() => go('Product', p)}
                        >
                          {t('Edit')}
                        </button>
                        <button
                          type="button"
                          aria-label={t('Restock') + ' ' + p.name}
                          onClick={() => go('Restock', p)}
                        >
                          {t('Restock')}
                        </button>
                      </div>
                    )
                  )}
                </div>
              )
            })}
            {!visible.length && !!products.length && (
              <p>{t('No matching products.')}</p>
            )}
          </div>
          {sale ? (
            <div className="shopfoot">
              {paymentAmount && paymentAmount !== total && (
                <p>
                  {total > paymentAmount
                    ? L('UPI part', 'UPI हिस्सा')
                    : t('Basket must match this payment.')}{' '}
                  {money(paymentAmount)}
                </p>
              )}
              {!!paymentAmount &&
                total > paymentAmount &&
                !!basket.length &&
                !invalid && (
                  <button
                    type="button"
                    className="outline"
                    onClick={() => {
                      go('Checkout')
                      pay('Split')
                      setShare(amountText(paymentAmount))
                    }}
                  >
                    {L('Also received cash', 'नकद भी मिला')} ·{' '}
                    {money(total - paymentAmount)}
                  </button>
                )}
              {invalid && <p role="alert">{t(invalid)}</p>}
              <button
                type="button"
                className="primary"
                disabled={
                  !!invalid ||
                  !basket.length ||
                  (!!paymentAmount && total !== paymentAmount)
                }
                onClick={() => go('Checkout')}
              >
                {t('Review sale ·')} {money(total)}
              </button>
            </div>
          ) : (
            <p>
              {t(
                'Use Sell items to deduct stock. Amount-only entries leave quantities unchanged.',
              )}
            </p>
          )}
        </>
      )}
      {edit && (
        <>
          <label>
            {t('Product name')}
            <input
              name="product"
              required
              maxLength={40}
              defaultValue={selected?.name}
            />
          </label>
          <label>
            {t('Shortcut name (optional)')}
            <input
              name="alias"
              maxLength={40}
              defaultValue={selected?.alias}
              placeholder={L('e.g. chai', 'जैसे चाय')}
            />
          </label>
          <label>
            {t('Barcode (optional)')}
            <input
              inputMode="numeric"
              name="barcode"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={t('Digits below the barcode')}
            />
          </label>
          <Scanner onRead={setCode} />
          <label>
            {t('Unit')}
            <select
              name="unit"
              disabled={!!selected}
              defaultValue={selected?.unit}
            >
              {units.map((u) => (
                <option key={u} value={u}>
                  {t(u)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {L(
              'Quick sale quantity (optional)',
              'त्वरित बिक्री की मात्रा (वैकल्पिक)',
            )}
            <input
              name="quickQty"
              inputMode="decimal"
              placeholder="1"
              defaultValue={selected?.quickQty ? selected.quickQty / 1000 : ''}
            />
          </label>
          <label>
            {t('Selling price per unit (₹)')}
            <input
              required
              inputMode="decimal"
              name="price"
              defaultValue={selected ? amountText(selected.price) : ''}
            />
          </label>
          <label>
            {t('Unit cost for margin (₹, optional)')}
            <input
              inputMode="decimal"
              name="unitCost"
              defaultValue={
                selected?.unitCost ? amountText(selected.unitCost) : ''
              }
            />
            <small>
              {t('Set this manually. Changes apply to future sales only.')}
            </small>
          </label>
          {!selected && (
            <label>
              {t('Opening quantity')}
              <input
                required
                name="opening"
                inputMode="decimal"
                defaultValue="0"
              />
            </label>
          )}
          <label>
            {t('Low stock at or below')}
            <input
              required
              name="low"
              inputMode="decimal"
              defaultValue={selected ? selected.low / 1000 : 0}
            />
          </label>
          {selected && (
            <details>
              <summary>{t('Correct stock count')}</summary>
              <p>
                {t(
                  'For damage or counting errors only. This does not change money received or spent.',
                )}
              </p>
              <label>
                {t('Actual quantity on hand')}
                <input
                  name="count"
                  inputMode="decimal"
                  placeholder={String(
                    products.find((p) => p.id === selected.id)!.left / 1000,
                  )}
                />
              </label>
              <label>
                {t('Reason')}
                <input
                  name="reason"
                  maxLength={80}
                  placeholder={t('e.g. Damaged pack')}
                />
              </label>
            </details>
          )}
          {selected && (
            <details>
              <summary>{t('Stock movements')}</summary>
              <p>
                {t('Opening ·')} {selected.opening / 1000} {t(selected.unit)}
              </p>
              {Object.entries(book.days)
                .sort(([a], [b]) => b.localeCompare(a))
                .map(([day, d]) =>
                  d.entries.map((e) => {
                    const l = e.lines?.find((l) => l.id === selected.id)
                    return (
                      l && (
                        <p key={day + e.id}>
                          {day} · {e.time} ·{' '}
                          {t(
                            e.returnOf
                              ? 'Refund'
                              : e.kind === 'Expense'
                                ? 'Purchase'
                                : e.kind,
                          )}{' '}
                          ·{' '}
                          {e.returnOf && !e.resell
                            ? '0 × '
                            : e.kind === 'Expense'
                              ? '+'
                              : '−'}
                          {l.qty / 1000} {t(l.unit)} · {money(lineTotal(l))}
                        </p>
                      )
                    )
                  }),
                )}
              <b>{t('Count corrections')}</b>
              {book.adjustments
                ?.filter((a) => a.id === selected.id)
                .map((a, i) => (
                  <p key={i}>
                    {new Date(a.at).toLocaleString()} · {a.delta > 0 ? '+' : ''}
                    {a.delta / 1000} {t(selected.unit)} · {a.reason}
                  </p>
                ))}
            </details>
          )}
          <button className="primary">{t('Save product')}</button>
        </>
      )}
      {buy && selected && (
        <>
          <strong>
            {t('Restock ·')} {selected.name}
          </strong>
          <label>
            {t('Quantity purchased (')}
            {t(selected.unit)})
            <input
              required
              inputMode="decimal"
              name="qty"
              onChange={(e) => {
                setPurchase({ ...purchase, qty: e.target.value })
                confirm(false)
              }}
            />
          </label>
          <label>
            {t('Cost per')} {t(selected.unit)} (₹)
            <input
              required
              inputMode="decimal"
              name="cost"
              onChange={(e) => {
                setPurchase({ ...purchase, cost: e.target.value })
                confirm(false)
              }}
            />
          </label>
          <strong aria-live="polite">
            {t('Purchase total ·')} {t(purchaseTotal || '—')}
          </strong>
          <label>
            {t('Supplier (optional)')}
            <input
              name="note"
              maxLength={40}
              placeholder={t('Supplier label')}
            />
          </label>
          <p>
            {t(
              'This adds stock and records a paid expense. Do not enter the expense again.',
            )}
          </p>
        </>
      )}
      {mode === 'Checkout' && (
        <div className="bill">
          {basket.map((l) => (
            <div key={l.id}>
              <span>
                {l.name}
                <small>
                  {l.qty / 1000} {t(l.unit)} × {money(l.price)}
                </small>
              </span>
              <b>{money(lineTotal(l))}</b>
            </div>
          ))}
          <div>
            <b>{t('Total')}</b>
            <b>{money(total)}</b>
          </div>
        </div>
      )}
      {(buy || mode === 'Checkout') && (
        <>
          {!paymentAmount && (
            <div className="paychoice">
              {(buy
                ? ['Cash', 'UPI']
                : staff
                  ? ['Cash', 'UPI', 'Split']
                  : ['Cash', 'UPI', 'Split', 'Credit']
              ).map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={p === payment}
                  onClick={() => {
                    pay(p)
                    confirm(false)
                    fail('')
                  }}
                >
                  {t(p)}
                </button>
              ))}
            </div>
          )}
          {payment === 'Split' && (
            <>
              <label>
                {t('UPI share (₹)')}
                <input
                  inputMode="decimal"
                  required
                  readOnly={!!paymentAmount}
                  value={share}
                  onChange={(e) => {
                    setShare(e.target.value)
                    confirm(false)
                  }}
                />
              </label>
              <strong aria-live="polite">
                {invalidShare
                  ? L('Enter less than the bill total.', 'बिल से कम राशि भरें।')
                  : t('Cash') +
                    ' ' +
                    money(total - upiShare) +
                    ' · UPI ' +
                    money(upiShare)}
              </strong>
            </>
          )}
          {(payment === 'UPI' || payment === 'Split') && (
            <label className="upiverify">
              <input
                type="checkbox"
                required
                checked={confirmed}
                onChange={(e) => confirm(e.target.checked)}
              />
              {t('I confirmed')} {t(buy ? 'payment' : 'receipt')}{' '}
              {t('in my UPI app.')}{' '}
              {payment === 'Split' &&
                L(
                  'I also received the cash shown.',
                  'दिखाई गई नकद रकम भी मिली।',
                )}
            </label>
          )}
          {payment === 'Credit' && (
            <label>
              {t('Customer label')}
              <input name="note" maxLength={32} required />
              {t('No money received. Collect later in Customer khata.')}
            </label>
          )}
          {payment === 'Credit' && (
            <label>
              {t('Due date (optional)')}
              <input name="dueOn" type="date" min={date} />
            </label>
          )}
          {!buy && payment === 'Cash' && (
            <label>
              {t('Cash received (₹, optional)')}
              <input
                inputMode="decimal"
                placeholder={amountText(total)}
                value={tender}
                onChange={(e) => setTender(e.target.value)}
              />
              {change !== null && (
                <span aria-live="polite">
                  {Number.isNaN(change)
                    ? t('Check amount')
                    : t(short ? 'Still due' : 'Change') +
                      ' · ' +
                      money(Math.abs(change))}
                </span>
              )}
            </label>
          )}
          <button
            className="primary"
            disabled={
              short ||
              invalidShare ||
              ((payment === 'UPI' || payment === 'Split') && !confirmed)
            }
          >
            {t(
              buy
                ? 'Save purchase'
                : 'Record ' +
                    (payment === 'UPI' ? payment : payment.toLowerCase()) +
                    ' sale',
            )}
          </button>
        </>
      )}
      {error && <p role="alert">{t(error)}</p>}
    </form>
  )
}
