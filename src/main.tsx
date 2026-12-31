import { createRoot } from 'react-dom/client'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode, FormEvent } from 'react'
import {
  CalendarDays,
  Store,
  ArrowRight,
  Plus,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  History,
  ListOrdered,
  Settings,
  CircleHelp,
  Calculator,
  LockKeyhole,
  Banknote,
  ScanLine,
  Pencil,
  CircleCheck,
  Info,
  X,
  Download,
  ReceiptText,
  ArrowDownLeft,
  ArrowUpRight,
  Menu,
  AlertCircle,
  BookOpen,
  Check,
  PanelTop,
  Search,
  Trash2,
  ShieldCheck,
  Bell,
  House,
  Wallet,
} from 'lucide-react'
import {
  dateKey,
  shift,
  freshDay,
  demoBook,
  demoDay,
  summarize,
  closeDay,
  reopenDay,
  updateDay,
  paise,
} from './ledger'
import type {
  Book,
  Channel,
  Entry,
  Kind,
  Report,
  Day,
  ReceiptIssue,
} from './ledger'
import { ReceiptReview } from './ReceiptReview'
import { OwnerDesk, OwnerNotice } from './OwnerDesk'
import { alertAgent, closingAgent, markRead, trackingAgent } from './agents'
import { amountText, money } from './money'
import { freshState, load, storageKey } from './storage'
import type { State } from './storage'
import '@fontsource-variable/dm-sans'
import './style.css'
import './counter.css'
import { StockBar, Shop } from './Shop'
import { Backup } from './Backup'
import { lineTotal, trading } from './inventory'
import { accounts } from './khata'

const dateLabel = (key: string) =>
  new Date(key + 'T12:00').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
const channelName = (key: Channel) => (key === 'cash' ? 'Cash' : 'UPI')
const kinds: Kind[] = ['Sale', 'Expense', 'Credit sale', 'Collection']
const channels: Channel[] = ['cash', 'upi']
const pages = [
  'Daily close',
  'Transactions',
  'Close history',
  'Owner desk',
] as const
const navIcons = [PanelTop, ListOrdered, History, Bell]
const dock = [
  ['Home', House],
  ['Entries', ListOrdered],
  ['Reports', History],
  ['Alerts', Bell],
] as const
const shortcuts = [
  { label: 'Cash sale', kind: 'Sale', channel: 'cash', icon: Banknote },
  { label: 'UPI sale', kind: 'Sale', channel: 'upi', icon: ScanLine },
  { label: 'Expense', kind: 'Expense', channel: 'cash', icon: Wallet },
  {
    label: 'Credit sale',
    kind: 'Credit sale',
    channel: 'cash',
    icon: BookOpen,
  },
] as const

function QuickEntry({
  choice,
  date,
}: {
  choice: (typeof shortcuts)[number]
  date: string
}) {
  const [amount, setAmount] = useState('')
  const [time] = useState(() => new Date().toTimeString().slice(0, 5))
  const [channel, setChannel] = useState<Channel>(choice.channel)
  return (
    <div className="quick-form">
      <p>
        {dateLabel(date)} · {time}
      </p>
      <input type="hidden" name="time" value={time} />
      <label className="quick-amount">
        Amount (₹)
        <input
          name="amount"
          required
          inputMode="decimal"
          value={amount}
          placeholder="0.00"
          onChange={(e) => setAmount(e.target.value)}
        />
      </label>
      <div className="presets">
        {[10, 20, 50, 100, 200, 500].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={amount === String(n)}
            onClick={() => setAmount(String(n))}
          >
            ₹{n}
          </button>
        ))}
      </div>
      {choice.kind === 'Expense' && (
        <div className="preset-channel" role="group" aria-label="Paid by">
          {channels.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={channel === c}
              onClick={() => setChannel(c)}
            >
              {channelName(c)}
            </button>
          ))}
        </div>
      )}
      {choice.kind === 'Credit sale' && (
        <p>Credit goes to this customer’s khata. No money received today.</p>
      )}
      <input type="hidden" name="channel" value={channel} />
      <label>
        Description (optional)
        <input
          name="title"
          maxLength={60}
          placeholder="What was it for?"
        />
      </label>
    </div>
  )
}

function Modal({
  title,
  children,
  dismiss,
}: {
  title: string
  children: ReactNode
  dismiss: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog ref={ref} onCancel={dismiss} aria-label={title}>
      <header>
        <h2>{title}</h2>
        <button aria-label="Dismiss" onClick={dismiss}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  )
}

function Difference({ value }: { value: number | null }) {
  if (value === null) return <span className="muted">Pending</span>
  return value === 0 ? (
    <span className="positive row">
      <CircleCheck />
      Balanced
    </span>
  ) : (
    <span className="short">
      {money(Math.abs(value))} {value < 0 ? 'short' : 'over'}
    </span>
  )
}

function checkLabel(totals: ReturnType<typeof summarize>) {
  const { counted, mismatch, issueCount } = totals
  const prefix =
    counted !== null && !mismatch ? 'Totals match, receipts' : 'Receipts'
  return (
    prefix +
    ' unverified (' +
    issueCount +
    (issueCount === 1 ? ' group' : ' groups') +
    ')'
  )
}

function issueLine(i: ReceiptIssue) {
  return [
    i.time,
    money(i.amount),
    i.reason,
    i.receipts + ' in file',
    i.upi + ' in UPI ledger',
  ].join(' · ')
}

function ReportView({ day }: { day: Day }) {
  const totals = summarize(day)
  return (
    <div className="preview">
      {channels.map((c) => (
        <div key={c} className="spread">
          <div>
            <b>{channelName(c)}</b>
            <p>
              {money(day[c]!)} counted · {money(totals[c])} expected
            </p>
          </div>
          <Difference value={c === 'cash' ? totals.cashDiff : totals.upiDiff} />
        </div>
      ))}
      {day.receiptCheck &&
        (totals.issueCount ? (
          <div>
            <strong className="short">{checkLabel(totals)}</strong>
            <div
              className="unpaired"
              tabIndex={0}
              aria-label="Receipt discrepancies"
              role="region"
            >
              {day.receiptCheck.issues.map((i) => (
                <p key={i.time + '/' + i.amount}>{issueLine(i)}</p>
              ))}
            </div>
          </div>
        ) : (
          <span className="positive">
            UPI receipts verified ({day.receiptCheck.pairs})
          </span>
        ))}
    </div>
  )
}

function download(report: Report) {
  const { day, date, closedAt, note, reopened, shop: name } = report
  const totals = summarize(day)
  const lines = [
    name + ' | ' + date,
    'Closed ' + closedAt,
    'Opening cash ' + money(day.opening),
    ...channels.map(
      (c) =>
        channelName(c) +
        ' expected ' +
        money(totals[c]) +
        ' | counted ' +
        money(day[c]!) +
        ' | difference ' +
        money(day[c]! - totals[c]),
    ),
    'Net difference ' + money(totals.variance!),
    ...(day.receiptCheck
      ? [
          totals.issueCount ? checkLabel(totals) : 'UPI receipts verified',
          'Matched pairs ' + day.receiptCheck.pairs,
          ...day.receiptCheck.issues.map(issueLine),
        ]
      : ['UPI receipts not checked']),
    ...(day.corrections ?? []).map(
      (c) =>
        'Cash → UPI | ' +
        c.title +
        ' | ' +
        c.time +
        ' | ' +
        money(c.amount) +
        ' | confirmed ' +
        c.checkedAt,
    ),
    'Closing note: ' + (note || '—'),
    ...(reopened ? ['Reopened: ' + reopened] : []),
    '',
    'Entries',
    ...day.entries.map((e) =>
      [
        e.time,
        e.title,
        e.kind,
        e.kind === 'Credit sale' ? 'Khata' : channelName(e.channel),
        money(e.amount),
      ].join(' | '),
    ),
  ]
  downloadText(
    'Tillwise-' + date + '-' + closedAt.replace(/[^0-9]/g, '') + '.txt',
    lines.join('\n'),
  )
}

function downloadText(name: string, body: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([body], { type: 'text/plain;charset=utf-8' }),
  )
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

function Recovery({ raw, reset }: { raw: string; reset: () => void }) {
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState('')
  return (
    <main className="card recovery">
      <span className="row">
        <ReceiptText /> Tillwise
      </span>
      <h1>We couldn’t read your saved book</h1>
      <p>
        Your records are still in this browser. Download a copy before starting
        over. The file may contain private shop data.
      </p>
      <button
        className="primary"
        onClick={() => downloadText('Tillwise-saved-data.txt', raw)}
      >
        <Download /> Download saved data
      </button>
      <button className="outline" onClick={() => setConfirming(true)}>
        Start fresh
      </button>
      {confirming && (
        <Modal title="Start fresh?" dismiss={() => setConfirming(false)}>
          <div className="recovery-confirm">
            <p>
              This permanently replaces both shops and their saved reports in
              this browser. You can’t undo this or import the downloaded file
              into Tillwise.
            </p>
            {error && (
              <p role="alert" className="short">
                {error}
              </p>
            )}
            <div className="row">
              <button className="outline" onClick={() => setConfirming(false)}>
                Cancel
              </button>
              <button
                className="primary danger"
                onClick={() => {
                  try {
                    reset()
                  } catch {
                    setError(
                      'Could not start fresh. Your saved data is unchanged.',
                    )
                  }
                }}
              >
                Start fresh
              </button>
            </div>
          </div>
        </Modal>
      )}
    </main>
  )
}

function App() {
  const [saved, setSaved] = useState(load)
  const [revision, setRevision] = useState(0)
  function refresh() {
    setSaved(load())
    setRevision((previous) => previous + 1)
  }
  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) refresh()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  function persist(next: State) {
    const raw = JSON.stringify(next)
    try {
      // A second tab may have written before its storage event reached us.
      if (localStorage.getItem(storageKey) !== saved.raw) {
        refresh()
        return
      }
      localStorage.setItem(storageKey, raw)
    } catch {
      throw Error('Could not save on this device. Check browser storage space.')
    }
    setSaved({ raw, state: next })
  }

  if (saved.raw === undefined) {
    return (
      <main className="card recovery">
        <h1>Cannot access browser storage</h1>
        <p>
          Check storage permissions and try again. No records were overwritten.
        </p>
        <button className="primary" onClick={refresh}>
          Try again
        </button>
      </main>
    )
  }
  if (!saved.state) {
    return (
      <Recovery
        key={revision}
        raw={saved.raw}
        reset={() => persist(freshState())}
      />
    )
  }
  return (
    <ClosingBook state={saved.state} persist={persist} revision={revision} />
  )
}

function ClosingBook({
  state,
  persist,
  revision,
}: {
  state: State
  persist: (next: State) => void
  revision: number
}) {
  // A null selection follows local today. A deliberately selected past date stays fixed.
  const [today, setToday] = useState(dateKey)
  const [pastDate, setPastDate] = useState<string | null>(null)
  const date = pastDate ?? today
  function setDate(value: string) {
    const now = dateKey()
    setToday(now)
    setPastDate(value === now ? null : value)
  }
  const [page, setPage] = useState<number>(0)
  const [menu, setMenu] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All')
  const [modal, setModal] = useState('')
  const [error, setError] = useState('')
  const [entry, setEntry] = useState<Entry>()
  const [kind, setKind] = useState<Kind>('Sale')
  const [quick, setQuick] = useState<(typeof shortcuts)[number]>(shortcuts[0])
  const [selected, setSelected] = useState<Report>()
  const [counts, setCounts] = useState<Record<number, number>>({})
  const [notice, setNotice] = useState('')
  const picker = useRef<HTMLInputElement>(null)
  const demo = state.active === 'demo'
  const stored = state[state.active]
  const book =
    demo && date === today && !stored.days[date]
      ? { ...stored, days: { ...stored.days, [date]: demoDay() } }
      : stored
  useEffect(() => {
    // Keep the date (and any unsaved demo sample) pinned throughout a dialog.
    if (modal) return
    let timer: number
    function rollOver() {
      window.clearTimeout(timer)
      const now = new Date()
      setToday(dateKey(now))
      const midnight = new Date(now)
      midnight.setHours(24, 0, 0, 0)
      timer = window.setTimeout(rollOver, midnight.getTime() - now.getTime())
    }
    rollOver()
    window.addEventListener('focus', rollOver)
    document.addEventListener('visibilitychange', rollOver)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', rollOver)
      document.removeEventListener('visibilitychange', rollOver)
    }
  }, [modal])
  const day = book.days[date] ?? freshDay()
  const s = summarize(day)
  const customers = useMemo(() => accounts(book), [book])
  const [period, setPeriod] = useState('')
  const month = modal === 'Trading summary' ? trading(book, period) : null
  const [collectFrom, setCollectFrom] = useState('')
  const inbox = useMemo(
    () => alertAgent(trackingAgent(book, today), book.alertReads),
    [book, today],
  )
  const desk = { inbox, plan: closingAgent(day), date, dateLabel }
  const cashCount =
    Object.entries(counts).reduce(
      (sum, [denom, count]) => sum + Number(denom) * count,
      0,
    ) * 100
  const current = book.reports.find((r) => r.date === date && !r.reopened)
  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => setNotice(''), 3400)
    return () => clearTimeout(id)
  }, [notice])
  useEffect(() => {
    if (revision) {
      setModal('')
      setNotice('Records updated in another tab.')
    }
  }, [revision])
  function open(title = '') {
    setMenu(false)
    setModal(title)
    setError('')
  }
  function go(p: number) {
    window.scrollTo(0, 0)
    setPage(p)
    setQuery('')
    setFilter('All')
    open()
  }
  function save(next: State) {
    persist(next)
    open()
  }
  function saveBook(next: Book) {
    save({ ...state, [state.active]: next })
  }
  function saveDay(patch: Partial<Day>) {
    saveBook(updateDay(book, date, { ...day, ...patch }))
  }
  function changeStore() {
    try {
      save({ ...state, active: demo ? 'personal' : 'demo' })
      setDate(dateKey())
      go(0)
    } catch (err) {
      setError((err as Error).message)
    }
  }
  function edit(e?: Entry) {
    setCollectFrom('')
    setEntry(e)
    setKind(e?.kind ?? 'Sale')
    open(e?.lines ? 'Item details' : e ? 'Transaction details' : 'Add entry')
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const field = (name: string) => String(data.get(name) ?? '').trim()
    const amount = () => paise(field('amount'))
    try {
      if (isEntry) {
        if (!amount()) throw Error('Enter an amount above zero.')
        if (
          modal === 'Quick entry' &&
          kind === 'Credit sale' &&
          !field('account')
        )
          throw Error('Enter a customer nickname for this khata.')
        const record: Entry = {
          account:
            kind === 'Credit sale' || kind === 'Collection'
              ? field('account') || undefined
              : undefined,
          id: entry?.id ?? crypto.randomUUID(),
          time: field('time'),
          kind,
          amount: amount(),
          title: field('title') || kind,
          channel: field('channel') === 'upi' ? 'upi' : 'cash',
        }
        const entries = [
          record,
          ...day.entries.filter((item) => item.id !== record.id),
        ]
        saveDay({
          entries: entries.sort((a, b) => b.time.localeCompare(a.time)),
        })
        setNotice(
          modal === 'Quick entry'
            ? quick.label + ' · ' + money(record.amount) + ' saved'
            : 'Entry saved',
        )
      } else if (modal === 'Reset demo' && demo) {
        save({ ...state, demo: demoBook(dateKey()) })
        go(0)
        setDate(dateKey())
        setNotice('Demo restored. Personal records unchanged.')
      } else if (modal === 'Delete entry') {
        saveDay({
          entries: day.entries.filter((item) => item.id !== entry?.id),
        })
      } else if (modal === 'Opening cash') saveDay({ opening: amount() })
      else if (modal === 'Cash count') saveDay({ cash: amount() })
      else if (modal === 'UPI total') {
        const raw = field('amount')
        saveDay({ upi: raw.startsWith('-') ? -paise(raw.slice(1)) : amount() })
      } else if (modal === 'Cash calculator') saveDay({ cash: cashCount })
      else if (modal === 'Close day') {
        saveBook(closeDay(book, date, field('note')))
        setNotice('Day closed. Report saved to close history.')
      } else if (modal === 'Reopen day')
        saveBook(reopenDay(book, date, field('note')))
      else if (modal === 'Settings') {
        if (!field('name')) throw Error('Enter a shop name.')
        saveBook({ ...book, name: field('name') })
      }
    } catch (err) {
      setError((err as Error).message)
    }
  }
  const entries =
    page === 0
      ? day.entries.slice(0, 5)
      : day.entries.filter(
          (e) =>
            (filter === 'All' || filter === e.kind) &&
            [
              e.title,
              e.account ?? '',
              e.kind,
              e.kind === 'Credit sale' ? 'Khata' : channelName(e.channel),
              amountText(e.amount),
            ]
              .join(' ')
              .toLowerCase()
              .includes(query.toLowerCase()),
        )
  function amountField(label: string, value?: number | null) {
    return (
      <label>
        {label}
        <input
          autoFocus
          name="amount"
          required
          inputMode={modal === 'UPI total' ? 'text' : 'decimal'}
          placeholder="0.00"
          defaultValue={value == null ? '' : amountText(value)}
          onFocus={(e) => e.target.select()}
        />
      </label>
    )
  }
  function counter(c: Channel) {
    const label = c === 'cash' ? 'Cash count' : 'UPI total'
    return (
      <button
        disabled={day.locked}
        className="counter"
        aria-label={
          label + ' · ' + (day[c] === null ? 'Enter amount' : money(day[c]))
        }
        onClick={() => open(label)}
      >
        {day[c] === null ? 'Enter amount' : money(day[c])}
        {!day.locked && <Pencil />}
      </button>
    )
  }
  const isEntry =
    modal === 'Transaction details' ||
    modal === 'Add entry' ||
    modal === 'Quick entry'
  return (
    <>
      {menu && (
        <button
          className="scrim"
          aria-label="Hide menu"
          onClick={() => setMenu(false)}
        />
      )}
      <aside className={menu ? 'visible' : ''}>
        <div className="brand row">
          <span className="logo">
            <ReceiptText />
          </span>
          Tillwise
        </div>
        <button className="store" onClick={() => open('Switch shop')}>
          <Store />
          <span>
            <b>{book.name}</b>
            <small>{demo ? 'Demo shop' : 'Personal shop'}</small>
          </span>
          <ChevronsUpDown />
        </button>
        <nav>
          {pages.map((name, i) => {
            const Icon = navIcons[i]
            return (
              <button
                key={name}
                aria-current={i === page ? 'page' : undefined}
                onClick={() => go(i)}
              >
                <Icon />
                {name}
                {i === 3 && inbox.unread > 0 && (
                  <span className="owner-badge">{inbox.unread}</span>
                )}
              </button>
            )
          })}
        </nav>
        <div className="spacer" />
        <nav>
          <button onClick={() => open('Guide')}>
            <CircleHelp />
            How it works
          </button>
          <button onClick={() => open('Settings')}>
            <Settings />
            Settings
          </button>
        </nav>
        <div className="local row">
          <ShieldCheck />
          <span>Saved on this device</span>
        </div>
      </aside>
      <main>
        <div className="wrap">
          <header className="top">
            <div className="row">
              <button
                className="hamburger"
                onClick={() => setMenu(true)}
                aria-label="Show menu"
              >
                <Menu />
              </button>
              <h1>{pages[page]}</h1>
              {page < 2 && (
                <span className={'pill ' + (day.locked ? 'locked' : '')}>
                  <i />
                  {day.locked ? 'Closed' : 'Open'}
                </span>
              )}
              <button
                className="phone-shop"
                aria-label={
                  (demo ? 'Demo · ' : '') + book.name + ' · Change shop'
                }
                onClick={() => open('Switch shop')}
              >
                <Store />
                <span>{demo ? 'Demo' : book.name}</span>
                <ChevronsUpDown />
              </button>
            </div>
            {page < 2 && (
              <div className="actions row">
                <div className="date row">
                  <button
                    aria-label="Previous day"
                    onClick={() => setDate(shift(date, -1))}
                  >
                    <ChevronLeft />
                  </button>
                  <button onClick={() => picker.current?.showPicker()}>
                    <CalendarDays />
                    {date === today ? 'Today, ' : ''}
                    {dateLabel(date)}
                  </button>
                  <input
                    aria-label="Select date"
                    ref={picker}
                    type="date"
                    max={today}
                    value={date}
                    onChange={(e) => {
                      if (e.target.value && e.target.value <= dateKey())
                        setDate(e.target.value)
                    }}
                  />
                  <button
                    aria-label="Next day"
                    disabled={date >= today}
                    onClick={() => setDate(shift(date, 1))}
                  >
                    <ChevronRight />
                  </button>
                </div>
                {!day.locked && (
                  <button className="primary" onClick={() => edit()}>
                    <Plus />
                    Add entry
                  </button>
                )}
                {day.locked && (
                  <button
                    className="outline"
                    onClick={() => open('Reopen day')}
                  >
                    Reopen day
                  </button>
                )}
              </div>
            )}
          </header>
          {page === 3 && (
            <OwnerDesk
              {...desk}
              openDay={(key) => {
                setDate(key)
                go(0)
              }}
              start={(action) => {
                if (action === 'Closing report') {
                  if (!current) {
                    go(0)
                    return
                  }
                  setSelected(current)
                }
                open(action)
              }}
              acknowledge={(item) => saveBook(markRead(stored, item))}
            />
          )}
          {page === 0 && (
            <>
              <section className="hero">
                <div className="row">
                  Expected balance
                  <button
                    aria-label="Explain expected balance"
                    onClick={() => open('Guide')}
                  >
                    <Info />
                  </button>
                </div>
                <strong>{money(s.expected)}</strong>
                <div className="split row">
                  <span>
                    <Banknote />
                    Cash <b>{money(s.cash)}</b>
                  </span>
                  <i />
                  <span>
                    <ScanLine />
                    UPI <b>{money(s.upi)}</b>
                  </span>
                </div>
              </section>
              {!day.locked && (
                <div
                  className="shortcuts"
                  role="group"
                  aria-label="Quick entry"
                >
                  {shortcuts.map((choice) => (
                    <button
                      key={choice.label}
                      onClick={() => {
                        setEntry(undefined)
                        setQuick(choice)
                        setKind(choice.kind)
                        open('Quick entry')
                      }}
                    >
                      <span>
                        <choice.icon />
                      </span>
                      {choice.label}
                    </button>
                  ))}
                </div>
              )}
              <OwnerNotice {...desk} visit={() => go(3)} />
              <StockBar
                book={book}
                canSell={!day.locked && date === today}
                manage={() => open('Stock')}
                sell={() => open('Sell items')}
              />
              <button
                className="khata-link"
                onClick={() => open('Customer khata')}
              >
                <BookOpen />
                Customer khata{' '}
                <strong>
                  {money(customers.reduce((sum, c) => sum + c.due, 0))} due
                </strong>
                <ArrowRight />
              </button>
              <div className="columns">
                <section className="card recon">
                  <header>
                    <h2>Money check</h2>
                    {!day.locked && (
                      <div className="row checkTools">
                        <button
                          className="link"
                          onClick={() => open('Check UPI')}
                        >
                          <ScanLine />
                          Check UPI
                        </button>
                        <button
                          className="link"
                          onClick={() => {
                            setCounts({})
                            open('Cash calculator')
                          }}
                        >
                          <Calculator />
                          Count cash
                        </button>
                      </div>
                    )}
                  </header>
                  <div className="grid head">
                    <span>Payment</span>
                    <span>Expected</span>
                    <span>Counted</span>
                    <span>Difference</span>
                  </div>
                  {channels.map((c) => (
                    <div className="grid channel" key={c}>
                      <span className="row">
                        <span className={'glyph ' + c}>
                          {c === 'cash' ? <Banknote /> : <ScanLine />}
                        </span>
                        {channelName(c)}
                      </span>
                      <span>{money(s[c])}</span>
                      {counter(c)}
                      <Difference
                        value={c === 'cash' ? s.cashDiff : s.upiDiff}
                      />
                    </div>
                  ))}
                  {s.issueCount > 0 && (
                    <div className="receipt-warning" role="status">
                      <AlertCircle />
                      {checkLabel(s)}
                    </div>
                  )}
                  <footer className="spread">
                    {day.locked ? (
                      <span className="row positive">
                        <LockKeyhole />
                        Day closed
                      </span>
                    ) : s.counted === null ? (
                      <span className="muted">
                        {day.cash === null && day.upi === null
                          ? 'Enter cash and UPI totals'
                          : day.cash === null
                            ? 'Enter cash count'
                            : 'Enter UPI total'}
                      </span>
                    ) : s.mismatch ? (
                      <button
                        className="short"
                        onClick={() => open('Review difference')}
                      >
                        <AlertCircle />
                        Review difference
                        <ChevronRight />
                      </button>
                    ) : s.issueCount ? (
                      <button
                        className="link"
                        onClick={() => open('Receipt discrepancies')}
                      >
                        Review receipts <ChevronRight />
                      </button>
                    ) : (
                      <span className="row positive">
                        <CircleCheck />
                        {day.receiptCheck ? 'All matched' : 'Totals match'}
                      </span>
                    )}
                    {day.locked ? (
                      <button
                        className="primary"
                        onClick={() => {
                          setSelected(current)
                          open('Closing report')
                        }}
                      >
                        View report
                        <ArrowRight />
                      </button>
                    ) : (
                      <button
                        className="primary"
                        disabled={s.counted === null}
                        onClick={() => open('Close day')}
                      >
                        <LockKeyhole />
                        Close day
                      </button>
                    )}
                  </footer>
                </section>
                <section className="card summary">
                  <header>
                    <h2>Day summary</h2>
                    <button
                      className="muted"
                      aria-label="Explain summary"
                      onClick={() => open('Guide')}
                    >
                      <Info />
                    </button>
                  </header>
                  <div className="lines">
                    <div>
                      <span>
                        Opening cash
                        {!day.locked && (
                          <button
                            aria-label="Edit opening cash"
                            onClick={() => open('Opening cash')}
                          >
                            <Pencil />
                          </button>
                        )}
                      </span>
                      <b>{money(day.opening)}</b>
                    </div>
                    <div>
                      <span>Paid sales</span>
                      <b>{money(s.sales)}</b>
                    </div>
                    <div>
                      <span>Credit collected</span>
                      <b>{money(s.collections)}</b>
                    </div>
                    <div>
                      <span>Expenses</span>
                      <b className={s.expenses ? 'short' : ''}>
                        {money(-s.expenses)}
                      </b>
                    </div>
                    <div>
                      <span>
                        Credit sales <small>Excluded</small>
                      </span>
                      <b>{money(s.credit)}</b>
                    </div>
                  </div>
                </section>
              </div>
            </>
          )}
          {page < 2 ? (
            <section className="card list">
              {page === 0 ? (
                <header>
                  <h2>Recent transactions</h2>
                  <button className="link" onClick={() => go(1)}>
                    View all
                    <ArrowRight />
                  </button>
                </header>
              ) : (
                <header className="filters">
                  <div className="row">
                    <Search />
                    <input
                      type="search"
                      aria-label="Search transactions"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search transactions"
                    />
                  </div>
                  <select
                    aria-label="Filter entries"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option value="All">All types</option>
                    {kinds.map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </header>
              )}
              <div className="tx head">
                <span>Transaction</span>
                <span>Type</span>
                <span>Payment</span>
                <span>Time</span>
                <span>Amount</span>
              </div>
              {entries.map((e) => (
                <button key={e.id} className="tx" onClick={() => edit(e)}>
                  <span className="row">
                    <span
                      className={
                        'glyph ' +
                        (e.kind === 'Expense'
                          ? 'expense'
                          : e.kind === 'Credit sale'
                            ? 'credit'
                            : '')
                      }
                    >
                      {e.kind === 'Expense' ? (
                        <ArrowUpRight />
                      ) : e.kind === 'Credit sale' ? (
                        <BookOpen />
                      ) : (
                        <ArrowDownLeft />
                      )}
                    </span>
                    <b>
                      {e.account && !e.lines ? e.account + ' · ' : ''}
                      {e.title}
                    </b>
                  </span>
                  <span>{e.kind}</span>
                  <span className="row">
                    {e.kind === 'Credit sale' ? (
                      <>
                        <BookOpen />
                        Khata
                      </>
                    ) : e.channel === 'cash' ? (
                      <>
                        <Banknote />
                        Cash
                      </>
                    ) : (
                      <>
                        <ScanLine />
                        UPI
                      </>
                    )}
                  </span>
                  <span>{e.time}</span>
                  <b className={e.kind === 'Expense' ? 'short' : ''}>
                    {money(e.amount * (e.kind === 'Expense' ? -1 : 1))}
                  </b>
                </button>
              ))}
              {!entries.length && (
                <p className="empty">
                  {day.entries.length
                    ? 'No matching entries.'
                    : 'No entries for this day.'}
                </p>
              )}
            </section>
          ) : page === 2 ? (
            <section className="card list">
              <header>
                <h2>Closing reports</h2>
                <button
                  className="outline"
                  onClick={() => {
                    setPeriod(date.slice(0, 7))
                    open('Trading summary')
                  }}
                >
                  Monthly
                </button>
              </header>
              {book.reports.map((r) => (
                <button
                  className="report"
                  key={r.closedAt}
                  onClick={() => {
                    setSelected(r)
                    open('Closing report')
                  }}
                >
                  <b>{dateLabel(r.date)}</b>
                  <span>
                    {r.reopened && 'Reopened · '}
                    {r.day.receiptCheck?.issues.length
                      ? checkLabel(summarize(r.day))
                      : summarize(r.day).mismatch
                        ? 'With difference'
                        : r.day.receiptCheck
                          ? 'All matched'
                          : 'Totals match'}
                  </span>
                  <b>{money(summarize(r.day).counted!)}</b>
                  <ChevronRight />
                </button>
              ))}
              {!book.reports.length && (
                <p className="empty">Close a day to save your first report.</p>
              )}
            </section>
          ) : null}
          {demo && (
            <button className="demo" onClick={() => open('Switch shop')}>
              Using sample data · Switch to your shop <ArrowRight />
            </button>
          )}
        </div>
      </main>
      {!menu && (
        <nav className="phone-nav" aria-label="Shop navigation">
          {dock.map(([name, Icon], i) => (
            <button
              key={name}
              aria-current={i === page ? 'page' : undefined}
              onClick={() => go(i)}
            >
              <span>
                <Icon />
                {i === 3 && inbox.unread > 0 && (
                  <b aria-hidden="true">{inbox.unread}</b>
                )}
              </span>
              {name}
            </button>
          ))}
        </nav>
      )}
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
      {modal === 'Shop backup' && !demo ? (
        <Modal title={modal} dismiss={() => open()}>
          <Backup
            current={stored}
            download={downloadText}
            restore={(next) => {
              saveBook(next)
              go(0)
              setDate(dateKey())
              setNotice('Personal shop restored.')
            }}
          />
        </Modal>
      ) : modal === 'Stock' || modal === 'Sell items' ? (
        <Modal title={modal} dismiss={() => open()}>
          <Shop
            start={modal}
            date={date}
            book={book}
            save={(next, msg) => {
              saveBook(next)
              setNotice(msg)
            }}
          />
        </Modal>
      ) : null}
      {modal && !['Stock', 'Sell items', 'Shop backup'].includes(modal) && (
        <Modal
          key={modal}
          title={modal === 'Quick entry' ? quick.label : modal}
          dismiss={() => open()}
        >
          <form onSubmit={submit}>
            {month && (
              <>
                <label>
                  Month
                  <select
                    value={period}
                    onChange={(e) => setPeriod(e.target.value)}
                  >
                    {[
                      ...new Set([
                        date.slice(0, 7),
                        ...Object.keys(book.days).map((d) => d.slice(0, 7)),
                      ]),
                    ]
                      .sort()
                      .reverse()
                      .map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                  </select>
                </label>
                <div className="bill">
                  <div>
                    Sales including credit<b>{money(month.sales)}</b>
                  </div>
                  <div>
                    Sales with unit cost<b>{money(month.covered)}</b>
                  </div>
                  <div>
                    Estimated gross profit
                    <b>{month.covered ? money(month.gross) : '—'}</b>
                  </div>
                  <div>
                    Paid restocks<b>{money(month.purchases)}</b>
                  </div>
                </div>
                <p>
                  Profit uses the unit costs saved at checkout. It excludes
                  sales without costs and operating expenses.
                </p>
                <strong>Purchase history</strong>
                {!month.orders.length && <p>No paid restocks this month.</p>}
                {month.orders.map((o) => (
                  <div key={o.date + o.entry.id}>
                    <strong>
                      {o.supplier} · {money(o.entry.amount)}
                    </strong>
                    <p>
                      {o.date} · {channelName(o.entry.channel)} ·{' '}
                      {o.entry.title}
                    </p>
                  </div>
                ))}
              </>
            )}
            {modal === 'Customer khata' && (
              <>
                <p>
                  Current balances for labelled credit and collections only. Use
                  a unique nickname per customer. Earlier entries without labels
                  are excluded.
                </p>
                {!customers.length && (
                  <p>
                    Add a customer label on a credit sale to start tracking.
                  </p>
                )}
                {customers.map((c) => (
                  <div key={c.label} className="customer">
                    <details>
                      <summary>
                        {c.label} · {money(c.due)} due
                      </summary>
                      {c.history
                        .slice()
                        .reverse()
                        .map(({ entry: e, date: d }) => (
                          <p key={d + e.id}>
                            {d} · {e.time} ·{' '}
                            {e.kind === 'Collection'
                              ? channelName(e.channel) + ' received'
                              : 'Credit'}{' '}
                            · {money(e.amount)}
                          </p>
                        ))}
                    </details>
                    {c.due > 0 && !day.locked && date === today && (
                      <button
                        type="button"
                        className="outline"
                        onClick={() => {
                          setCollectFrom(c.label)
                          setKind('Collection')
                          setEntry(undefined)
                          open('Add entry')
                        }}
                      >
                        Collect from {c.label}
                      </button>
                    )}
                  </div>
                ))}
              </>
            )}
            {isEntry && (kind === 'Credit sale' || kind === 'Collection') && (
              <label>
                Customer label (khata)
                {kind === 'Collection' ? (
                  <select
                    name="account"
                    disabled={day.locked}
                    required={!!collectFrom || !!entry?.account}
                    defaultValue={entry?.account ?? collectFrom}
                  >
                    <option value="">Unlinked collection</option>
                    {customers.map((c) => (
                      <option key={c.label} value={c.label}>
                        {c.label} · {money(c.due)} due
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    disabled={day.locked}
                    name="account"
                    list="customer-names"
                    required={modal === 'Quick entry' || !!entry?.account}
                    defaultValue={entry?.account}
                    maxLength={32}
                    placeholder={
                      modal === 'Quick entry'
                        ? 'Required · use a unique nickname'
                        : 'Optional · use a unique nickname'
                    }
                  />
                )}
                <datalist id="customer-names">
                  {customers.map((c) => (
                    <option key={c.label} value={c.label} />
                  ))}
                </datalist>
              </label>
            )}
            {modal === 'Item details' && entry?.lines && (
              <>
                <b>
                  {entry.kind} · {money(entry.amount)} ·{' '}
                  {entry.kind === 'Credit sale'
                    ? 'Khata'
                    : channelName(entry.channel)}
                </b>
                {entry.lines.map((l) => (
                  <p key={l.id}>
                    {l.name} · {l.qty / 1000} {l.unit} × {money(l.price)} ={' '}
                    {money(lineTotal(l))}
                  </p>
                ))}
                {entry.kind !== 'Expense' && (
                  <button
                    type="button"
                    className="outline"
                    onClick={() =>
                      downloadText(
                        'Sale-' + date + '-' + entry.id + '.txt',
                        [
                          book.name,
                          date + ' · ' + entry.time,
                          ...entry.lines!.map(
                            (l) =>
                              l.name +
                              ' · ' +
                              l.qty / 1000 +
                              ' ' +
                              l.unit +
                              ' × ' +
                              money(l.price) +
                              ' = ' +
                              money(lineTotal(l)),
                          ),
                          'Total ' + money(entry.amount),
                          entry.kind === 'Credit sale'
                            ? 'On credit · unpaid'
                            : 'Recorded payment · ' +
                              channelName(entry.channel),
                        ].join('\n'),
                      )
                    }
                  >
                    Download sale summary
                  </button>
                )}
                {!day.locked && (
                  <>
                    <p>
                      To correct quantities, delete this entry and record it
                      again.
                    </p>
                    <button
                      type="button"
                      className="short outline"
                      onClick={() => open('Delete entry')}
                    >
                      Delete entry
                    </button>
                  </>
                )}
              </>
            )}
            {modal === 'Check UPI' && (
              <ReceiptReview
                day={day}
                date={date}
                demo={demo}
                onSave={(next, comparison) => {
                  saveBook(updateDay(book, date, next, comparison))
                  setNotice(
                    next.corrections !== day.corrections
                      ? 'Payment moved to UPI. Both channels match.'
                      : 'UPI count saved. Entries unchanged.',
                  )
                }}
              />
            )}
            {modal === 'Quick entry' && (
              <QuickEntry choice={quick} date={date} />
            )}
            {isEntry && modal !== 'Quick entry' && (
              <fieldset disabled={day.locked}>
                <p>Entry date · {dateLabel(date)}</p>
                <label>
                  Entry type
                  <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value as Kind)}
                  >
                    {kinds.map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </label>
                {kind === 'Credit sale' && (
                  <p>
                    Without a customer label, this sale counts as credit but
                    won’t appear in customer khata. No money received today.
                  </p>
                )}
                {kind === 'Collection' && (
                  <p>Payment received against an earlier credit sale.</p>
                )}
                {amountField('Amount (₹)', entry?.amount)}
                <label>
                  Description
                  <input
                    name="title"
                    maxLength={60}
                    placeholder="e.g. Grocery sale"
                    defaultValue={entry?.title}
                  />
                </label>
                <div className="row">
                  {kind !== 'Credit sale' && (
                    <label>
                      Payment
                      <select name="channel" defaultValue={entry?.channel}>
                        <option value="cash">Cash</option>
                        <option value="upi">UPI</option>
                      </select>
                    </label>
                  )}
                  <label>
                    Time
                    <input
                      type="time"
                      name="time"
                      required
                      defaultValue={
                        entry?.time ?? new Date().toTimeString().slice(0, 5)
                      }
                    />
                  </label>
                </div>
              </fieldset>
            )}
            {modal === 'Delete entry' && (
              <p>
                Remove {entry?.title} for {money(entry!.amount)} from{' '}
                {dateLabel(date)}? This cannot be undone.
                {entry?.lines && ' This also reverses the stock movement.'}
              </p>
            )}
            {modal === 'Cash count' &&
              amountField(
                'Cash in the drawer, including opening cash (₹)',
                day.cash,
              )}
            {modal === 'Opening cash' &&
              amountField(
                'Cash in the drawer at the start of the day (₹)',
                day.opening,
              )}
            {modal === 'UPI total' &&
              amountField('UPI received minus UPI expenses (₹)', day.upi)}
            {modal === 'Cash calculator' && (
              <>
                <p>
                  Enter the number of notes and coins in the drawer. Only the
                  total is saved.
                </p>
                <div className="denoms">
                  {[500, 200, 100, 50, 20, 10, 5, 2, 1].map((d) => (
                    <label key={d}>
                      ₹{d}
                      <input
                        type="number"
                        step="1"
                        min="0"
                        max="99999"
                        placeholder="0"
                        onChange={(e) =>
                          setCounts({
                            ...counts,
                            [d]: Number(e.target.value),
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
                <div className="spread">
                  Cash counted <b>{money(cashCount)}</b>
                </div>
              </>
            )}
            {modal === 'Close day' && (
              <>
                <p>
                  Save the report for {dateLabel(date)} and lock its entries.
                  You can reopen the day with a reason.
                </p>
                <ReportView day={day} />
                <label>
                  {s.issueCount
                    ? 'Explain the unverified receipts'
                    : s.mismatch
                      ? 'Explain the difference'
                      : 'Closing note (optional)'}
                  <textarea
                    name="note"
                    maxLength={400}
                    required={s.requiresNote}
                  />
                </label>
              </>
            )}
            {modal === 'Reopen day' && (
              <label>
                Why are you reopening {dateLabel(date)}?
                <textarea required name="note" maxLength={400} />
              </label>
            )}
            {modal === 'Receipt discrepancies' && <ReportView day={day} />}
            {modal === 'Review difference' && (
              <>
                <ReportView day={day} />
                {s.variance === 0 && (
                  <p>
                    The differences cancel out. Check for a payment entered
                    under the wrong channel.
                  </p>
                )}
                {channels.map((c) => {
                  const diff = c === 'cash' ? s.cashDiff : s.upiDiff
                  if (!diff) return null
                  const possible = day.entries.filter(
                    (e) =>
                      e.kind !== 'Credit sale' && e.amount === Math.abs(diff),
                  )
                  return (
                    <div key={c}>
                      <b>{channelName(c)}</b>
                      <p>
                        {c === 'cash'
                          ? 'Recount notes and coins, check the opening float and look for unrecorded expenses.'
                          : 'Check the date, pending transfers and expenses in your UPI app.'}
                      </p>
                      {possible.length > 0 && (
                        <p>
                          Entries of the same amount to check:{' '}
                          {possible
                            .map((e) => e.title + ' at ' + e.time)
                            .join(', ')}
                          .
                        </p>
                      )}
                    </div>
                  )
                })}
                <button
                  type="button"
                  className="primary"
                  onClick={() => open('Check UPI')}
                >
                  <ScanLine />
                  Check UPI
                </button>
                <button type="button" className="link" onClick={() => go(1)}>
                  Check transactions
                  <ArrowRight />
                </button>
              </>
            )}
            {modal === 'Closing report' && selected && (
              <>
                <b>
                  {selected.shop} · {dateLabel(selected.date)}
                </b>
                <p>Saved {new Date(selected.closedAt).toLocaleString()}</p>
                <ReportView day={selected.day} />
                {selected.day.corrections?.map((c) => (
                  <p key={c.checkedAt}>
                    Confirmed Cash → UPI · {c.title} · {c.time} ·{' '}
                    {money(c.amount)}
                  </p>
                ))}
                {selected.note && <p>{selected.note}</p>}
                {selected.reopened && <p>Reopened · {selected.reopened}</p>}
                <button
                  type="button"
                  className="primary"
                  onClick={() => download(selected)}
                >
                  <Download />
                  Download report
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDate(selected.date)
                    go(0)
                  }}
                >
                  Open day
                  <ArrowRight />
                </button>
              </>
            )}
            {modal === 'Switch shop' && (
              <>
                <p>
                  Sample data and your own entries stay separate. Both are
                  stored in this browser on this device.
                </p>
                <button type="button" className="primary" onClick={changeStore}>
                  <Store />
                  Switch to {demo ? state.personal.name : state.demo.name}
                </button>
              </>
            )}
            {modal === 'Reset demo' && demo && (
              <p>
                Replace all demo entries and reports with the original sample?
                Your personal shop will stay unchanged.
              </p>
            )}
            {modal === 'Settings' && (
              <>
                <label>
                  Shop name
                  <input
                    name="name"
                    maxLength={32}
                    required
                    defaultValue={book.name}
                  />
                </label>
                <p>
                  {demo ? 'You are editing the demo shop. ' : ''}Records stay in
                  this browser. Clearing site data can remove them. Download
                  reports from Close history to keep a copy.
                </p>
                {!demo && (
                  <button
                    type="button"
                    className="outline"
                    onClick={() => open('Shop backup')}
                  >
                    Backup and restore
                  </button>
                )}
                <button
                  className="link"
                  type="button"
                  onClick={() => open('Switch shop')}
                >
                  Switch shop
                  <ArrowRight />
                </button>
                {demo && (
                  <button
                    type="button"
                    className="link"
                    onClick={() => open('Reset demo')}
                  >
                    Reset demo
                  </button>
                )}
              </>
            )}
            {modal === 'Guide' && (
              <>
                <b>Working offline</b>
                <p>
                  The website needs internet to open or reload. You can keep
                  working while it stays open. To start offline, extract the
                  release ZIP and open index.html in Chrome. The website and
                  file have separate books. Back up My shop before switching.
                </p>
                <b>1. Set the opening cash</b>
                <p>
                  Use the pencil in Day summary to enter the float you started
                  with.
                </p>
                <b>2. Record the day</b>
                <p>
                  Expected balance equals opening cash plus paid sales and
                  credit collections, less expenses. Credit sales remain
                  separate until paid.
                </p>
                <b>3. Compare both channels</b>
                <p>
                  Enter all cash in the drawer and the net UPI amount for the
                  day. Choose Check UPI to compare a CSV or try sample receipts
                  in the demo. Tap an entry in Transactions to edit it.
                </p>
                <b>4. Close and download</b>
                <p>
                  Add a note for any difference. Save your report from Close
                  history. Data stays in this browser.
                </p>
                <b>5. Owner desk</b>
                <p>
                  Three offline agents guide the selected close, track
                  unresolved days and flag new issues for the owner. They run
                  while Tillwise is open. Alerts stay in this shop on this
                  device. Reading one leaves balances and reports unchanged.
                </p>
              </>
            )}
            {error && (
              <p className="short" role="alert">
                {error}
              </p>
            )}
            {![
              'Customer khata',
              'Trading summary',
              'Item details',
              'Guide',
              'Check UPI',
              'Review difference',
              'Receipt discrepancies',
              'Switch shop',
              'Closing report',
            ].includes(modal) &&
              !(isEntry && day.locked) && (
                <footer className="row">
                  {isEntry && entry && (
                    <button
                      type="button"
                      aria-label="Delete entry"
                      className="short"
                      onClick={() => open('Delete entry')}
                    >
                      <Trash2 />
                    </button>
                  )}
                  <button type="button" onClick={() => open()}>
                    Cancel
                  </button>
                  <button
                    className={
                      'primary ' +
                      (['Delete entry', 'Reset demo'].includes(modal)
                        ? 'danger'
                        : '')
                    }
                  >
                    {modal === 'Close day' ||
                    modal === 'Reset demo' ||
                    modal === 'Reopen day' ||
                    modal === 'Delete entry'
                      ? modal
                      : isEntry
                        ? 'Save entry'
                        : modal === 'Cash calculator'
                          ? 'Use total'
                          : 'Save'}
                    <Check />
                  </button>
                </footer>
              )}
          </form>
        </Modal>
      )}
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
