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
          Stock
          <small>
            {list.length ? list.length + ' products' : 'Add products'}
            {low > 0 && <em> · {low} low</em>}
          </small>
        </span>
        <ChevronRight />
      </button>
      {canSell && list.length > 0 && (
        <button className="primary" onClick={sell}>
          <ShoppingBasket />
          Sell items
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
  save,
}: {
  book: Book
  date: string
  start: 'Stock' | 'Sell items'
  save: (b: Book, msg: string) => void
}) {
  const [mode, setMode] = useState<Mode>(start)
  const [selected, pick] = useState<Product>()
  const [query, search] = useState('')
  const [code, setCode] = useState('')
  const [low, filter] = useState(false)
  const [cart, setCart] = useState<Record<string, string>>({})
  const [error, fail] = useState('')
  const [payment, pay] = useState('Cash')
  const [confirmed, confirm] = useState(false)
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
    setPurchase({ qty: '', cost: '' })
    pick(p)
    setMode(next)
    fail('')
    search('')
    filter(false)
    confirm(false)
    pay('Cash')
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
      invalid = name + ' · ' + (err as Error).message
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
            save(next, name + ' saved')
            return
          }
          if (!buy && mode !== 'Checkout') return
          if (short) throw Error('Check cash received.')
          if (payment === 'UPI' && !confirmed)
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
          )
          save(
            next,
            (buy ? 'Purchase' : payment + ' sale') +
              ' · ' +
              money(buy ? lineTotal(lines[0]) : total) +
              ' saved',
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
            Back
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
                Current stock. Select today and open the day to make changes.
              </p>
            ) : (
              <button
                type="button"
                className="outline"
                onClick={() => go('Product')}
              >
                <Plus />
                Add product
              </button>
            ))}
          {products.length > 0 ? (
            <div className="findstock">
              <input
                type="search"
                aria-label="Find product"
                placeholder="Name or barcode"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              {!sale && (
                <button
                  type="button"
                  aria-pressed={low}
                  onClick={() => filter(!low)}
                >
                  Low stock
                </button>
              )}
            </div>
          ) : (
            <p>
              Add what is on your shelves now. Opening stock does not change
              your cash balance.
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
                      {money(p.price)} / {p.unit} · {p.left / 1000} {p.unit}{' '}
                      left
                    </small>
                    {status && <em>{status}</em>}
                  </div>
                  {sale ? (
                    <input
                      aria-label={'Quantity of ' + p.name}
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
                          aria-label={'Edit ' + p.name}
                          onClick={() => go('Product', p)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          aria-label={'Restock ' + p.name}
                          onClick={() => go('Restock', p)}
                        >
                          Restock
                        </button>
                      </div>
                    )
                  )}
                </div>
              )
            })}
            {!visible.length && !!products.length && (
              <p>No matching products.</p>
            )}
          </div>
          {sale ? (
            <div className="shopfoot">
              {invalid && <p role="alert">{invalid}</p>}
              <button
                type="button"
                className="primary"
                disabled={!!invalid || !basket.length}
                onClick={() => go('Checkout')}
              >
                Review sale · {money(total)}
              </button>
            </div>
          ) : (
            <p>
              Use Sell items to deduct stock. Amount-only entries leave
              quantities unchanged.
            </p>
          )}
        </>
      )}
      {edit && (
        <>
          <label>
            Product name
            <input
              name="product"
              required
              maxLength={40}
              defaultValue={selected?.name}
            />
          </label>
          <label>
            Barcode (optional)
            <input
              inputMode="numeric"
              name="barcode"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Digits below the barcode"
            />
          </label>
          <Scanner onRead={setCode} />
          <label>
            Unit
            <select
              name="unit"
              disabled={!!selected}
              defaultValue={selected?.unit}
            >
              {units.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </label>
          <label>
            Selling price per unit (₹)
            <input
              required
              inputMode="decimal"
              name="price"
              defaultValue={selected ? amountText(selected.price) : ''}
            />
          </label>
          <label>
            Unit cost for margin (₹, optional)
            <input
              inputMode="decimal"
              name="unitCost"
              defaultValue={
                selected?.unitCost ? amountText(selected.unitCost) : ''
              }
            />
            <small>
              Set this manually. Changes apply to future sales only.
            </small>
          </label>
          {!selected && (
            <label>
              Opening quantity
              <input
                required
                name="opening"
                inputMode="decimal"
                defaultValue="0"
              />
            </label>
          )}
          <label>
            Low stock at or below
            <input
              required
              name="low"
              inputMode="decimal"
              defaultValue={selected ? selected.low / 1000 : 0}
            />
          </label>
          {selected && (
            <details>
              <summary>Correct stock count</summary>
              <p>
                For damage or counting errors only. This does not change money
                received or spent.
              </p>
              <label>
                Actual quantity on hand
                <input
                  name="count"
                  inputMode="decimal"
                  placeholder={String(
                    products.find((p) => p.id === selected.id)!.left / 1000,
                  )}
                />
              </label>
              <label>
                Reason
                <input
                  name="reason"
                  maxLength={80}
                  placeholder="e.g. Damaged pack"
                />
              </label>
            </details>
          )}
          {selected && (
            <details>
              <summary>Stock movements</summary>
              <p>
                Opening · {selected.opening / 1000} {selected.unit}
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
                          {e.kind === 'Expense' ? 'Purchase' : e.kind} ·{' '}
                          {e.kind === 'Expense' ? '+' : '−'}
                          {l.qty / 1000} {l.unit} · {money(lineTotal(l))}
                        </p>
                      )
                    )
                  }),
                )}
              <b>Count corrections</b>
              {book.adjustments
                ?.filter((a) => a.id === selected.id)
                .map((a, i) => (
                  <p key={i}>
                    {new Date(a.at).toLocaleString()} · {a.delta > 0 ? '+' : ''}
                    {a.delta / 1000} {selected.unit} · {a.reason}
                  </p>
                ))}
            </details>
          )}
          <button className="primary">Save product</button>
        </>
      )}
      {buy && selected && (
        <>
          <strong>Restock · {selected.name}</strong>
          <label>
            Quantity purchased ({selected.unit})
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
            Cost per {selected.unit} (₹)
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
            Purchase total · {purchaseTotal || '—'}
          </strong>
          <label>
            Supplier (optional)
            <input name="note" maxLength={40} placeholder="Supplier label" />
          </label>
          <p>
            This adds stock and records a paid expense. Do not enter the expense
            again.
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
                  {l.qty / 1000} {l.unit} × {money(l.price)}
                </small>
              </span>
              <b>{money(lineTotal(l))}</b>
            </div>
          ))}
          <div>
            <b>Total</b>
            <b>{money(total)}</b>
          </div>
        </div>
      )}
      {(buy || mode === 'Checkout') && (
        <>
          <div className="paychoice">
            {(buy ? ['Cash', 'UPI'] : ['Cash', 'UPI', 'Credit']).map((p) => (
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
                {p}
              </button>
            ))}
          </div>
          {payment === 'UPI' && (
            <label className="upiverify">
              <input
                type="checkbox"
                required
                checked={confirmed}
                onChange={(e) => confirm(e.target.checked)}
              />
              I confirmed {buy ? 'payment' : 'receipt'} in my UPI app.
            </label>
          )}
          {payment === 'Credit' && (
            <label>
              Customer label
              <input name="note" maxLength={32} required />
              No money received. Collect later in Customer khata.
            </label>
          )}
          {!buy && payment === 'Cash' && (
            <label>
              Cash received (₹, optional)
              <input
                inputMode="decimal"
                placeholder={amountText(total)}
                value={tender}
                onChange={(e) => setTender(e.target.value)}
              />
              {change !== null && (
                <span aria-live="polite">
                  {Number.isNaN(change)
                    ? 'Check amount'
                    : (short ? 'Still due · ' : 'Change · ') +
                      money(Math.abs(change))}
                </span>
              )}
            </label>
          )}
          <button
            className="primary"
            disabled={short || (payment === 'UPI' && !confirmed)}
          >
            {buy
              ? 'Save purchase'
              : 'Record ' +
                (payment === 'UPI' ? payment : payment.toLowerCase()) +
                ' sale'}
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </form>
  )
}
