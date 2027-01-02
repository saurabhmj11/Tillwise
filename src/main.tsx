import { Counter } from './ShopAssistant'
import {
  paymentLabel,
  GapReview,
  History as EditLog,
  historyLines,
  local,
} from './GapReview'
import { AccessSettings, Locked, useAccess } from './Access'
import { OwnerTools, checksText } from './OwnerTools'
import { accountantCSV } from './operations'
import { PaymentInbox } from './PaymentInbox'
import { downloadText, StockDownload } from './StockFile'
import { language, switchLanguage, t } from './language'
import { createRoot } from 'react-dom/client'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode, FormEvent } from 'react'
import {
  Languages,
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
import './interface.css'
import './glass.css'

const dateLabel = (key: string) =>
  new Date(key + 'T12:00').toLocaleDateString(
    language === 'hi' ? 'hi-IN' : 'en-GB',
    {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    },
  )
const channelName = (key: Channel) => (key === 'cash' ? 'Cash' : 'UPI')
const kinds: Kind[] = [
  'Sale',
  'Expense',
  'Credit sale',
  'Collection',
  'Cash in',
  'Cash out',
]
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
        {t('Amount (₹)')}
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
        <div className="preset-channel" role="group" aria-label={t('Paid by')}>
          {channels.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={channel === c}
              onClick={() => setChannel(c)}
            >
              {t(channelName(c))}
            </button>
          ))}
        </div>
      )}
      {choice.kind === 'Credit sale' && (
        <p>
          {t('Credit goes to this customer’s khata. No money received today.')}
        </p>
      )}
      <input type="hidden" name="channel" value={channel} />
      <label>
        {t('Description (optional)')}
        <input
          name="title"
          maxLength={60}
          placeholder={t('What was it for?')}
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
    <dialog ref={ref} onCancel={dismiss} aria-label={t(title)}>
      <header>
        <h2>{t(title)}</h2>
        <button aria-label={t('Dismiss')} onClick={dismiss}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  )
}

function Difference({ value }: { value: number | null }) {
  if (value === null) return <span className="muted">{t('Pending')}</span>
  return value === 0 ? (
    <span className="positive row">
      <CircleCheck />
      {t('Balanced')}
    </span>
  ) : (
    <span className="short">
      {money(Math.abs(value))} {t(value < 0 ? 'short' : 'over')}
    </span>
  )
}

function checkLabel(totals: ReturnType<typeof summarize>) {
  const { counted, mismatch, issueCount } = totals
  if (language === 'hi')
    return (
      (counted !== null && !mismatch ? 'कुल बराबर है। ' : '') +
      'रसीद समूह जाँचना बाकी · ' +
      issueCount
    )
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
    t(i.reason),
    i.receipts + (language === 'hi' ? ' फ़ाइल में' : ' in file'),
    i.upi + (language === 'hi' ? ' UPI खाते में' : ' in UPI ledger'),
  ].join(' · ')
}

function ReportView({ day }: { day: Day }) {
  const totals = summarize(day)
  return (
    <div className="preview">
      {checksText(day).map((line, i) => (
        <p key={i}>{line}</p>
      ))}
      {channels.map((c) => (
        <div key={c} className="spread">
          <div>
            <b>{t(channelName(c))}</b>
            <p>
              {day[c] === null ? '—' : money(day[c]!)} {t('counted ·')}{' '}
              {c === 'cash' && day.cash === null ? '—' : money(totals[c])}{' '}
              {t('expected')}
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
              aria-label={t('Receipt discrepancies')}
              role="region"
            >
              {day.receiptCheck.issues.map((i) => (
                <p key={i.time + '/' + i.amount}>{issueLine(i)}</p>
              ))}
            </div>
          </div>
        ) : (
          <span className="positive">
            {t('UPI receipts verified (')}
            {day.receiptCheck.pairs})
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
    t('Closed') + ' ' + closedAt,
    t('Opening cash') + ' ' + money(day.opening),
    ...channels.map(
      (c) =>
        t(channelName(c)) +
        ' ' +
        t('expected') +
        ' ' +
        money(totals[c]) +
        ' | ' +
        t('counted') +
        ' ' +
        money(day[c]!) +
        ' | ' +
        t('difference') +
        ' ' +
        money(day[c]! - totals[c]),
    ),
    t('Net difference') + ' ' + money(totals.variance!),
    ...(day.receiptCheck
      ? [
          totals.issueCount ? checkLabel(totals) : t('UPI receipts verified'),
          t('Matched pairs') + ' ' + day.receiptCheck.pairs,
          ...day.receiptCheck.issues.map(issueLine),
        ]
      : [t('UPI receipts not checked')]),
    ...(day.corrections ?? []).map(
      (c) =>
        t('Cash → UPI') +
        ' | ' +
        c.title +
        ' | ' +
        c.time +
        ' | ' +
        money(c.amount) +
        ' | ' +
        t('confirmed') +
        ' ' +
        c.checkedAt,
    ),
    ...checksText(day),
    ...historyLines(day),
    t('Closing note') + ': ' + (note || '—'),
    ...(reopened ? [t('Reopened') + ': ' + reopened] : []),
    '',
    t('Entries'),
    ...day.entries.map((e) =>
      [
        e.time,
        e.title,
        t(
          e.returnOf
            ? e.account
              ? 'Credit note'
              : 'Refund'
            : e.deferred
              ? 'Supplier credit'
              : e.kind,
        ),
        paymentLabel(e),
        money(e.amount),
      ].join(' | '),
    ),
  ]
  downloadText(
    'Tillwise-' + date + '-' + closedAt.replace(/[^0-9]/g, '') + '.txt',
    lines.join('\n'),
  )
}

function Recovery({ raw, reset }: { raw: string; reset: () => void }) {
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState('')
  return (
    <main className="card recovery">
      <LanguageSwitch />
      <span className="row">
        <ReceiptText /> Tillwise
      </span>
      <h1>{t('We couldn’t read your saved book')}</h1>
      <p>
        {t(
          'Your records are still in this browser. Download a copy before starting over. The file may contain private shop data.',
        )}
      </p>
      <button
        className="primary"
        onClick={() => downloadText('Tillwise-saved-data.txt', raw)}
      >
        <Download /> {t('Download saved data')}
      </button>
      {localStorage.getItem('tillwise-previous') && (
        <button
          className="outline"
          onClick={() =>
            downloadText(
              'Tillwise-previous.json',
              localStorage.getItem('tillwise-previous')!,
            )
          }
        >
          {local(
            'Download previous personal book',
            'पिछली निजी बही डाउनलोड करें',
          )}
        </button>
      )}
      <button className="outline" onClick={() => setConfirming(true)}>
        {t('Start fresh')}
      </button>
      {confirming && (
        <Modal title="Start fresh?" dismiss={() => setConfirming(false)}>
          <div className="recovery-confirm">
            <p>
              {t(
                'This permanently replaces both shops and their saved reports in this browser. You can’t undo this or import the downloaded file into Tillwise.',
              )}
            </p>
            {error && (
              <p role="alert" className="short">
                {t(error)}
              </p>
            )}
            <div className="row">
              <button className="outline" onClick={() => setConfirming(false)}>
                {t('Cancel')}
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
                {t('Start fresh')}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </main>
  )
}

function LanguageSwitch() {
  return (
    <button
      type="button"
      className="language-switch"
      aria-label={language === 'en' ? 'हिन्दी में देखें' : 'View in English'}
      onClick={() => {
        switchLanguage()
        renderApp()
      }}
    >
      <Languages aria-hidden="true" />
      <span lang={language === 'en' ? 'hi' : 'en'}>
        {language === 'en' ? 'हिन्दी' : 'English'}
      </span>
    </button>
  )
}

function App() {
  const access = useAccess()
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
        return false
      }
      if (
        saved.state &&
        saved.state.personal !== next.personal &&
        Object.keys(saved.state.personal.days).length +
          (saved.state.personal.products?.length ?? 0) >
          0
      ) {
        try {
          localStorage.setItem(
            'tillwise-previous',
            JSON.stringify({
              format: 'tillwise-shop-2',
              shop: saved.state.personal,
            }),
          )
        } catch {
          localStorage.removeItem('tillwise-previous')
        }
      }
      try {
        localStorage.setItem(storageKey, raw)
      } catch {
        localStorage.removeItem('tillwise-previous')
        localStorage.setItem(storageKey, raw)
      }
      if (!saved.state) localStorage.removeItem('tillwise-previous')
    } catch {
      throw Error('Could not save on this device. Check browser storage space.')
    }
    setSaved({ raw, state: next })
    return true
  }

  if (saved.raw === undefined) {
    return (
      <main className="card recovery">
        <LanguageSwitch />
        <h1>{t('Cannot access browser storage')}</h1>
        <p>
          {t(
            'Check storage permissions and try again. No records were overwritten.',
          )}
        </p>
        <button className="primary" onClick={refresh}>
          {t('Try again')}
        </button>
      </main>
    )
  }
  if (access.locked) {
    const state = saved.state
    return (
      <Locked
        key={access.staff}
        access={access}
        book={state?.[state.active] ?? freshState().demo}
        save={(b) => !!state && persist({ ...state, [state.active]: b })}
      />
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
    <ClosingBook
      access={access}
      state={saved.state}
      persist={persist}
      revision={revision}
    />
  )
}

function ClosingBook({
  access,
  state,
  persist,
  revision,
}: {
  access: ReturnType<typeof useAccess>
  state: State
  persist: (next: State) => boolean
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
    const ok = persist(next)
    open()
    return ok
  }
  function saveBook(next: Book) {
    return save({ ...state, [state.active]: next })
  }
  function saveDay(patch: Partial<Day>, reason?: string) {
    saveBook(updateDay(book, date, { ...day, ...patch }, undefined, reason))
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
  const [split, setSplit] = useState(false)
  function edit(e?: Entry) {
    setSplit(!!e?.splitUpi)
    setCollectFrom('')
    setEntry(e)
    setKind(e?.kind ?? 'Sale')
    open(
      e?.lines || e?.pays || e?.returnOf
        ? 'Item details'
        : e
          ? 'Transaction details'
          : 'Add entry',
    )
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const field = (name: string) => String(data.get(name) ?? '').trim()
    const amount = () => paise(field('amount'))
    const reason = field('reason')
    if (
      ((isEntry && entry) ||
        modal === 'Delete entry' ||
        (modal === 'Opening cash' && day.opening !== 0)) &&
      !reason
    ) {
      setError(local('Enter a reason for the change.', 'बदलाव की वजह लिखें।'))
      return
    }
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
          dueOn:
            kind === 'Credit sale' ? field('dueOn') || undefined : undefined,
          splitUpi:
            kind === 'Sale' && field('channel') === 'split'
              ? paise(field('share'))
              : undefined,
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
        saveDay(
          {
            entries: entries.sort((a, b) => b.time.localeCompare(a.time)),
          },
          reason,
        )
        setNotice(
          modal === 'Quick entry'
            ? t(quick.label) + ' · ' + money(record.amount) + ' ' + t('saved')
            : 'Entry saved',
        )
      } else if (modal === 'Reset demo' && demo) {
        save({ ...state, demo: demoBook(dateKey()) })
        go(0)
        setDate(dateKey())
        setNotice('Demo restored. Personal records unchanged.')
      } else if (modal === 'Delete entry') {
        saveDay(
          {
            entries: day.entries.filter((item) => item.id !== entry?.id),
          },
          reason,
        )
      } else if (modal === 'Opening cash')
        saveDay({ opening: amount() }, reason || 'Opening cash')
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
        saveBook({
          ...book,
          name: field('name'),
          quietBelow: paise(field('limit') || '0'),
        })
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
              t(e.kind),
              paymentLabel(e),
              e.deferred
                ? 'Supplier credit'
                : e.kind === 'Credit sale'
                  ? 'Khata'
                  : channelName(e.channel),
              amountText(e.amount),
            ]
              .join(' ')
              .toLowerCase()
              .includes(query.toLowerCase()),
        )
  function amountField(label: string, value?: number | null) {
    return (
      <label>
        {t(label)}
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
          t(label) +
          ' · ' +
          (day[c] === null ? t('Enter amount') : money(day[c]))
        }
        onClick={() => open(label)}
      >
        {t(day[c] === null ? 'Enter amount' : money(day[c]))}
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
          aria-label={t('Hide menu')}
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
            <small>{t(demo ? 'Demo shop' : 'Personal shop')}</small>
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
                {t(name)}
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
            {t('How it works')}
          </button>
          {access.enabled && (
            <button onClick={access.lock}>
              <LockKeyhole />
              {local('Lock now', 'अभी लॉक करें')}
            </button>
          )}
          <button onClick={() => open('Settings')}>
            <Settings />
            {t('Settings')}
          </button>
        </nav>
        <div className="local row">
          <ShieldCheck />
          <span>{t('Saved on this device')}</span>
        </div>
      </aside>
      <main>
        <div className="wrap">
          <header className="top">
            <div className="row">
              <button
                className="hamburger"
                onClick={() => setMenu(true)}
                aria-label={t('Show menu')}
              >
                <Menu />
              </button>
              <h1>{t(pages[page])}</h1>
              {page < 2 && (
                <span className={'pill ' + (day.locked ? 'locked' : '')}>
                  <i />
                  {t(day.locked ? 'Closed' : 'Open')}
                </span>
              )}
              <LanguageSwitch />
              <button
                className="phone-shop"
                aria-label={
                  (demo ? t('Demo') + ' · ' : '') +
                  book.name +
                  ' · ' +
                  t('Change shop')
                }
                onClick={() => open('Switch shop')}
              >
                <Store />
                <span>{demo ? t('Demo') : book.name}</span>
                <ChevronsUpDown />
              </button>
            </div>
            {page < 2 && (
              <div className="actions row">
                <div className="date row">
                  <button
                    aria-label={t('Previous day')}
                    onClick={() => setDate(shift(date, -1))}
                  >
                    <ChevronLeft />
                  </button>
                  <button onClick={() => picker.current?.showPicker()}>
                    <CalendarDays />
                    {date === today ? t('Today,') + ' ' : ''}
                    {dateLabel(date)}
                  </button>
                  <input
                    aria-label={t('Select date')}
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
                    aria-label={t('Next day')}
                    disabled={date >= today}
                    onClick={() => setDate(shift(date, 1))}
                  >
                    <ChevronRight />
                  </button>
                </div>
                {!day.locked && (
                  <button className="primary" onClick={() => edit()}>
                    <Plus />
                    {t('Add entry')}
                  </button>
                )}
                {day.locked && (
                  <button
                    className="outline"
                    onClick={() => open('Reopen day')}
                  >
                    {t('Reopen day')}
                  </button>
                )}
              </div>
            )}
          </header>
          {page === 3 && (
            <OwnerTools
              key={state.active + date + revision}
              book={book}
              date={date}
              access={access}
              setup={() => open('Screen lock')}
              save={saveBook}
            />
          )}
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
                  {day.cash === null
                    ? local(
                        'Count cash to reveal the balance',
                        'शेष देखने के लिए नकद गिनें',
                      )
                    : t('Expected balance')}
                  <button
                    aria-label={t('Explain expected balance')}
                    onClick={() => open('Guide')}
                  >
                    <Info />
                  </button>
                </div>
                <strong>{day.cash === null ? '—' : money(s.expected)}</strong>
                <div className="split row">
                  <span>
                    <Banknote />
                    {t('Cash')} <b>{day.cash === null ? '—' : money(s.cash)}</b>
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
                  aria-label={t('Quick entry')}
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
                      {t(choice.label)}
                    </button>
                  ))}
                </div>
              )}
              <button
                className="counter-launch"
                onClick={() => open('Shop assistant')}
              >
                <span>{t('Shop assistant')}</span>
                <small>
                  {local(
                    'Speak · Supplier bills · Stock plan · Dues · Returns',
                    'बोलें · सप्लायर बिल · स्टॉक योजना · बकाया · वापसी',
                  )}
                </small>
                <ChevronRight />
              </button>
              <PaymentInbox
                key={state.active + revision}
                book={book}
                demo={demo}
                save={saveBook}
              />
              {!!book.reminders?.length && (
                <button className="outline" onClick={() => go(3)}>
                  {local('Check payments later', 'भुगतान बाद में जाँचें')} ·{' '}
                  {book.reminders.length}
                </button>
              )}
              <OwnerNotice {...desk} visit={() => go(3)} />
              <div className="shop-tools">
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
                  {t('Customer khata')}{' '}
                  <strong>
                    {money(customers.reduce((sum, c) => sum + c.due, 0))}{' '}
                    {t('due')}
                  </strong>
                  <ArrowRight />
                </button>
              </div>
              <div className="columns">
                <section className="card recon">
                  <header>
                    <h2>{t('Money check')}</h2>
                    {!day.locked && (
                      <div className="row checkTools">
                        <button
                          className="link"
                          onClick={() => open('Check UPI')}
                        >
                          <ScanLine />
                          {t('Check UPI')}
                        </button>
                        <button
                          className="link"
                          onClick={() => {
                            setCounts({})
                            open('Cash calculator')
                          }}
                        >
                          <Calculator />
                          {t('Count cash')}
                        </button>
                      </div>
                    )}
                  </header>
                  <div className="grid head">
                    <span>{t('Payment')}</span>
                    <span>{t('Expected')}</span>
                    <span>{t('Counted')}</span>
                    <span>{t('Difference')}</span>
                  </div>
                  {channels.map((c) => (
                    <div className="grid channel" key={c}>
                      <span className="row">
                        <span className={'glyph ' + c}>
                          {c === 'cash' ? <Banknote /> : <ScanLine />}
                        </span>
                        {t(channelName(c))}
                      </span>
                      <span>
                        {c === 'cash' && day.cash === null ? '—' : money(s[c])}
                      </span>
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
                        {t('Day closed')}
                      </span>
                    ) : s.counted === null ? (
                      <span className="muted">
                        {t(
                          day.cash === null && day.upi === null
                            ? 'Enter cash and UPI totals'
                            : day.cash === null
                              ? 'Enter cash count'
                              : 'Enter UPI total',
                        )}
                      </span>
                    ) : s.mismatch ? (
                      <button
                        className="short"
                        onClick={() => open('Review difference')}
                      >
                        <AlertCircle />
                        {t('Review difference')}
                        <ChevronRight />
                      </button>
                    ) : s.issueCount ? (
                      <button
                        className="link"
                        onClick={() => open('Receipt discrepancies')}
                      >
                        {t('Review receipts')} <ChevronRight />
                      </button>
                    ) : s.requiresNote ? (
                      <button className="short" onClick={() => go(3)}>
                        {local('Review owner checks', 'मालिक जाँच देखें')}
                      </button>
                    ) : (
                      <span className="row positive">
                        <CircleCheck />
                        {t(day.receiptCheck ? 'All matched' : 'Totals match')}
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
                        {t('View report')}
                        <ArrowRight />
                      </button>
                    ) : (
                      <button
                        className="primary"
                        disabled={s.counted === null}
                        onClick={() => open('Close day')}
                      >
                        <LockKeyhole />
                        {t('Close day')}
                      </button>
                    )}
                  </footer>
                </section>
                <section className="card summary">
                  <header>
                    <h2>{t('Day summary')}</h2>
                    <button
                      className="muted"
                      aria-label={t('Explain summary')}
                      onClick={() => open('Guide')}
                    >
                      <Info />
                    </button>
                  </header>
                  <div className="lines">
                    <div>
                      <span>
                        {t('Opening cash')}
                        {!day.locked && (
                          <button
                            aria-label={t('Edit opening cash')}
                            onClick={() => open('Opening cash')}
                          >
                            <Pencil />
                          </button>
                        )}
                      </span>
                      <b>{money(day.opening)}</b>
                    </div>
                    <div>
                      <span>{t('Paid sales')}</span>
                      <b>{money(s.sales)}</b>
                    </div>
                    <div>
                      <span>{t('Credit collected')}</span>
                      <b>{money(s.collections)}</b>
                    </div>
                    {s.drawer !== undefined && (
                      <div>
                        <span>{t('Cash movement')}</span>
                        <b>{money(s.drawer)}</b>
                      </div>
                    )}
                    <div>
                      <span>{t('Expenses')}</span>
                      <b className={s.expenses ? 'short' : ''}>
                        {money(-s.expenses)}
                      </b>
                    </div>
                    <div>
                      <span>
                        {t('Credit sales')} <small>{t('Excluded')}</small>
                      </span>
                      <b>{money(s.credit)}</b>
                    </div>
                  </div>
                </section>
              </div>
            </>
          )}
          {page < 2 && <EditLog day={day} />}
          {page < 2 ? (
            <section className="card list">
              {page === 0 ? (
                <header>
                  <h2>{t('Recent transactions')}</h2>
                  <button className="link" onClick={() => go(1)}>
                    {t('View all')}
                    <ArrowRight />
                  </button>
                </header>
              ) : (
                <header className="filters">
                  <div className="row">
                    <Search />
                    <input
                      type="search"
                      aria-label={t('Search transactions')}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={t('Search transactions')}
                    />
                  </div>
                  <select
                    aria-label={t('Filter entries')}
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option value="All">{t('All types')}</option>
                    {kinds.map((k) => (
                      <option key={k} value={k}>
                        {t(k)}
                      </option>
                    ))}
                  </select>
                </header>
              )}
              <div className="tx head">
                <span>{t('Transaction')}</span>
                <span>{t('Type')}</span>
                <span>{t('Payment')}</span>
                <span>{t('Time')}</span>
                <span>{t('Amount')}</span>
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
                      ) : e.kind === 'Credit sale' ||
                        (e.returnOf && e.account) ? (
                        <BookOpen />
                      ) : (
                        <ArrowDownLeft />
                      )}
                    </span>
                    <b>
                      {e.account && !e.lines && !e.returnOf
                        ? e.account + ' · '
                        : ''}
                      {e.title}
                    </b>
                  </span>
                  <span>
                    {t(
                      e.returnOf
                        ? e.account
                          ? 'Credit note'
                          : 'Refund'
                        : e.deferred
                          ? 'Supplier credit'
                          : e.kind,
                    )}
                  </span>
                  <span className="row">
                    {e.deferred ? (
                      t('Supplier credit')
                    ) : e.kind === 'Credit sale' ||
                      (e.returnOf && e.account) ? (
                      <>
                        <BookOpen />
                        {t('Khata')}
                      </>
                    ) : e.splitUpi ? (
                      t('Split')
                    ) : e.channel === 'cash' ? (
                      <>
                        <Banknote />
                        {t('Cash')}
                      </>
                    ) : (
                      <>
                        <ScanLine />
                        UPI
                      </>
                    )}
                  </span>
                  <span>{e.time}</span>
                  <b
                    className={
                      e.kind === 'Expense' || e.kind === 'Cash out'
                        ? 'short'
                        : ''
                    }
                  >
                    {money(
                      e.amount *
                        ((e.kind === 'Expense' && !e.deferred) ||
                        e.kind === 'Cash out'
                          ? -1
                          : 1),
                    )}
                  </b>
                </button>
              ))}
              {!entries.length && (
                <p className="empty">
                  {t(
                    day.entries.length
                      ? 'No matching entries.'
                      : 'No entries for this day.',
                  )}
                </p>
              )}
            </section>
          ) : page === 2 ? (
            <section className="card list">
              <header>
                <h2>{t('Closing reports')}</h2>
                <button
                  className="outline"
                  onClick={() => {
                    setPeriod(date.slice(0, 7))
                    open('Trading summary')
                  }}
                >
                  {t('Monthly')}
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
                    {r.reopened && t('Reopened') + ' · '}
                    {t(
                      r.day.receiptCheck?.issues.length
                        ? checkLabel(summarize(r.day))
                        : summarize(r.day).mismatch
                          ? 'With difference'
                          : r.day.receiptCheck
                            ? 'All matched'
                            : 'Totals match',
                    )}
                  </span>
                  <b>{money(summarize(r.day).counted!)}</b>
                  <ChevronRight />
                </button>
              ))}
              {!book.reports.length && (
                <p className="empty">
                  {t('Close a day to save your first report.')}
                </p>
              )}
            </section>
          ) : null}
          {demo && (
            <button className="demo" onClick={() => open('Switch shop')}>
              {t('Using sample data · Switch to your shop')} <ArrowRight />
            </button>
          )}
        </div>
      </main>
      {!menu && (
        <nav className="phone-nav" aria-label={t('Shop navigation')}>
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
              {t(name)}
            </button>
          ))}
        </nav>
      )}
      {notice && (
        <div role="status" className="toast">
          {t(notice)}
        </div>
      )}
      {modal === 'Screen lock' && (
        <Modal title={modal} dismiss={() => open()}>
          <AccessSettings access={access} done={() => open()} />
        </Modal>
      )}
      {modal === 'Shop assistant' && (
        <Modal title={modal} dismiss={() => open()}>
          <Counter book={book} date={date} save={saveBook} />
        </Modal>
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
      {modal &&
        ![
          'Screen lock',
          'Stock',
          'Sell items',
          'Shop backup',
          'Shop assistant',
        ].includes(modal) && (
          <Modal
            key={modal}
            title={modal === 'Quick entry' ? quick.label : modal}
            dismiss={() => open()}
          >
            <form onSubmit={submit}>
              {month && (
                <>
                  <label>
                    {t('Month')}
                    <select
                      value={period}
                      onChange={(e) => setPeriod(e.target.value)}
                    >
                      {[
                        ...new Set([
                          date.slice(0, 7),
                          ...Object.keys(book.days).map((d) => d.slice(0, 7)),
                          ...(book.products ?? []).flatMap((p) =>
                            Object.keys(p.openingRates ?? {}),
                          ),
                          ...(book.adjustments ?? []).map(
                            (a) =>
                              a.openingMonth ??
                              dateKey(new Date(a.at)).slice(0, 7),
                          ),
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
                      {t('Sales including credit')}
                      <b>{money(month.sales)}</b>
                    </div>
                    <div>
                      {t('Sales with unit cost')}
                      <b>{money(month.covered)}</b>
                    </div>
                    <div>
                      {t('Estimated gross profit')}
                      <b>{month.covered ? money(month.gross) : '—'}</b>
                    </div>
                    <div>
                      {t('Paid restocks')}
                      <b>{money(month.purchases)}</b>
                    </div>
                  </div>
                  <p>
                    {t(
                      'Profit uses the unit costs saved at checkout. It excludes sales without costs and operating expenses.',
                    )}
                  </p>
                  <button
                    type="button"
                    className="outline"
                    onClick={() =>
                      downloadText(
                        'Tillwise-ledger-' + period + '.csv',
                        accountantCSV(book, period),
                      )
                    }
                  >
                    {local('Download accountant CSV', 'लेखाकार CSV डाउनलोड करें')}
                  </button>
                  <small>
                    {local(
                      'Entries only. Excludes names and descriptions. No tax calculation.',
                      'सिर्फ एंट्री। नाम और विवरण शामिल नहीं हैं। कर नहीं जोड़ा गया है।',
                    )}
                  </small>
                  <StockDownload book={book} month={period} />
                  <strong>{t('Purchase history')}</strong>
                  {!month.orders.length && (
                    <p>{t('No paid restocks this month.')}</p>
                  )}
                  {month.orders.map((o) => (
                    <div key={o.date + o.entry.id}>
                      <strong>
                        {o.supplier} · {money(o.entry.amount)}
                      </strong>
                      <p>
                        {o.date} · {t(channelName(o.entry.channel))} ·{' '}
                        {o.entry.title}
                      </p>
                    </div>
                  ))}
                </>
              )}
              {modal === 'Customer khata' && (
                <>
                  <p>
                    {t(
                      'Current balances for labelled credit and collections only. Use a unique nickname per customer. Earlier entries without labels are excluded.',
                    )}
                  </p>
                  {!customers.length && (
                    <p>
                      {t(
                        'Add a customer label on a credit sale to start tracking.',
                      )}
                    </p>
                  )}
                  {customers.map((c) => (
                    <div key={c.label} className="customer">
                      <details>
                        <summary>
                          {c.label} · {money(c.due)} {t('due')}
                        </summary>
                        {c.history
                          .slice()
                          .reverse()
                          .map(({ entry: e, date: d }) => (
                            <p key={d + e.id}>
                              {d} · {e.time} ·{' '}
                              {e.kind === 'Collection'
                                ? t(channelName(e.channel)) +
                                  ' ' +
                                  t('received')
                                : e.returnOf
                                  ? t('Credit note')
                                  : t('Credit')}{' '}
                              · {money(e.amount)} {e.dueOn && ' · ' + e.dueOn}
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
                          {t('Collect from')} {c.label}
                        </button>
                      )}
                    </div>
                  ))}
                </>
              )}
              {isEntry && (kind === 'Credit sale' || kind === 'Collection') && (
                <label>
                  {t('Customer label (khata)')}
                  {kind === 'Collection' ? (
                    <select
                      name="account"
                      disabled={day.locked}
                      required={!!collectFrom || !!entry?.account}
                      defaultValue={entry?.account ?? collectFrom}
                    >
                      <option value="">{t('Unlinked collection')}</option>
                      {customers.map((c) => (
                        <option key={c.label} value={c.label}>
                          {c.label} · {money(c.due)} {t('due')}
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
                      placeholder={t(
                        modal === 'Quick entry'
                          ? 'Required · use a unique nickname'
                          : 'Optional · use a unique nickname',
                      )}
                    />
                  )}
                  <datalist id="customer-names">
                    {customers.map((c) => (
                      <option key={c.label} value={c.label} />
                    ))}
                  </datalist>
                </label>
              )}
              {isEntry && kind === 'Credit sale' && (
                <label>
                  {t('Due date (optional)')}
                  <input
                    type="date"
                    min={date}
                    name="dueOn"
                    defaultValue={entry?.dueOn}
                    disabled={day.locked}
                  />
                </label>
              )}
              {modal === 'Item details' && entry && (
                <>
                  <b>
                    {t(
                      entry.deferred
                        ? 'Supplier credit'
                        : entry.returnOf
                          ? entry.account
                            ? 'Credit note'
                            : 'Refund'
                          : entry.kind,
                    )}{' '}
                    · {money(entry.amount)} · {paymentLabel(entry)}
                  </b>
                  {entry.lines?.map((l) => (
                    <p key={l.id}>
                      {l.name} · {l.qty / 1000} {t(l.unit)} × {money(l.price)} ={' '}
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
                                t(l.unit) +
                                ' × ' +
                                money(l.price) +
                                ' = ' +
                                money(lineTotal(l)),
                            ),
                            t('Total') + ' ' + money(entry.amount),
                            entry.deferred
                              ? 'Supplier credit'
                              : entry.kind === 'Credit sale'
                                ? t('On credit · unpaid')
                                : t('Recorded payment') +
                                  ' · ' +
                                  paymentLabel(entry),
                          ].join('\n'),
                        )
                      }
                    >
                      {t('Download sale summary')}
                    </button>
                  )}
                  {!day.locked && (
                    <>
                      <p>
                        {t(
                          'To correct quantities, delete this entry and record it again.',
                        )}
                      </p>
                      <button
                        type="button"
                        className="short outline"
                        onClick={() => open('Delete entry')}
                      >
                        {t('Delete entry')}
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
                  <p>
                    {t('Entry date ·')} {dateLabel(date)}
                  </p>
                  <label>
                    {t('Entry type')}
                    <select
                      value={kind}
                      onChange={(e) => {
                        setSplit(e.target.value === 'Sale' && !!entry?.splitUpi)
                        setKind(e.target.value as Kind)
                      }}
                    >
                      {kinds.map((k) => (
                        <option key={k} value={k}>
                          {t(k)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {kind === 'Credit sale' && (
                    <p>
                      {t(
                        'Without a customer label, this sale counts as credit but won’t appear in customer khata. No money received today.',
                      )}
                    </p>
                  )}
                  {kind === 'Collection' && (
                    <p>
                      {t('Payment received against an earlier credit sale.')}
                    </p>
                  )}
                  {(kind === 'Cash in' || kind === 'Cash out') && (
                    <p>
                      {local(
                        'Float, safe transfer or owner withdrawal. Only changes the cash drawer.',
                        'खुले पैसे, तिजोरी या मालिक की निकासी। सिर्फ़ गल्ले की नकदी बदलती है।',
                      )}
                    </p>
                  )}
                  {amountField('Amount (₹)', entry?.amount)}
                  {kind === 'Sale' && split && (
                    <>
                      <label>
                        {t('UPI share (₹)')}
                        <input
                          name="share"
                          required
                          inputMode="decimal"
                          defaultValue={
                            entry?.splitUpi ? amountText(entry.splitUpi) : ''
                          }
                        />
                      </label>
                      <label>
                        <input type="checkbox" required style={{ width: 24 }} />
                        {local(
                          'UPI checked. The rest was cash.',
                          'UPI जाँचा। बाकी नकद मिला।',
                        )}
                      </label>
                    </>
                  )}
                  <label>
                    {t('Description')}
                    <input
                      name="title"
                      maxLength={60}
                      placeholder={t('e.g. Grocery sale')}
                      defaultValue={entry?.title}
                    />
                  </label>
                  <div className="row">
                    {kind !== 'Credit sale' &&
                      kind !== 'Cash in' &&
                      kind !== 'Cash out' && (
                        <label>
                          {t('Payment')}
                          <select
                            key={kind}
                            name="channel"
                            defaultValue={
                              entry?.splitUpi ? 'split' : entry?.channel
                            }
                            onChange={(e) =>
                              setSplit(e.target.value === 'split')
                            }
                          >
                            <option value="cash">{t('Cash')}</option>
                            <option value="upi">UPI</option>
                            {kind === 'Sale' && (
                              <option value="split">{t('Split')}</option>
                            )}
                          </select>
                        </label>
                      )}
                    <label>
                      {t('Time')}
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
              {((isEntry && entry && !day.locked) ||
                modal === 'Delete entry' ||
                (modal === 'Opening cash' && day.opening !== 0)) && (
                <label>
                  {local('Reason for change', 'बदलाव की वजह')}
                  <input required name="reason" maxLength={160} />
                </label>
              )}
              {modal === 'Delete entry' && (
                <p>
                  {t('Remove')} {entry?.title} {t('for')} {money(entry!.amount)}{' '}
                  {t('from')} {dateLabel(date)}
                  {t('? This cannot be undone.')}
                  {entry?.lines &&
                    ' ' + t('This also reverses the stock movement.')}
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
                    {t(
                      'Enter the number of notes and coins in the drawer. Only the total is saved.',
                    )}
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
                    {t('Cash counted')} <b>{money(cashCount)}</b>
                  </div>
                </>
              )}
              {modal === 'Close day' && (
                <>
                  <p>
                    {t('Save the report for')} {dateLabel(date)}{' '}
                    {t(
                      'and lock its entries. You can reopen the day with a reason.',
                    )}
                  </p>
                  <ReportView day={day} />
                  {day.handovers?.some((h) => !h.review) && (
                    <p className="short">
                      {t('Review the cash handover before closing.')}
                    </p>
                  )}
                  {s.mismatch && (
                    <button
                      type="button"
                      className="outline"
                      onClick={(e) => {
                        const field = e.currentTarget.form?.elements.namedItem(
                          'note',
                        ) as HTMLTextAreaElement
                        const gaps = channels.flatMap((c) => {
                          const diff = c === 'cash' ? s.cashDiff : s.upiDiff
                          return diff
                            ? [
                                t(channelName(c)) +
                                  ' ' +
                                  money(Math.abs(diff)) +
                                  ' ' +
                                  t(diff < 0 ? 'short' : 'over'),
                              ]
                            : []
                        })
                        if (s.issueCount) gaps.push(checkLabel(s))
                        const note =
                          local('Unexplained', 'कारण अज्ञात') +
                          ' · ' +
                          gaps.join(' · ')
                        if (!field.value.includes(note))
                          field.value = [field.value, note]
                            .filter(Boolean)
                            .join('\n')
                        field.focus()
                      }}
                    >
                      {local('Mark as unexplained', 'कारण अज्ञात लिखें')}
                    </button>
                  )}
                  <label>
                    {t(
                      s.issueCount
                        ? 'Explain the unverified receipts'
                        : s.requiresNote
                          ? 'Explain the difference'
                          : 'Closing note (optional)',
                    )}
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
                  {t('Why are you reopening')} {dateLabel(date)}?
                  <textarea required name="note" maxLength={400} />
                </label>
              )}
              {modal === 'Receipt discrepancies' && <ReportView day={day} />}
              {modal === 'Edit history' && <EditLog day={day} expanded />}
              {modal === 'Review difference' && (
                <GapReview
                  day={day}
                  previous={
                    book.days[shift(date, -1)]?.locked
                      ? (book.days[shift(date, -1)].cash ?? undefined)
                      : undefined
                  }
                  limit={book.quietBelow}
                  open={open}
                  edit={edit}
                  list={() => go(1)}
                  recount={(cash) => saveDay({ cash })}
                />
              )}
              {modal === 'Closing report' && selected && (
                <>
                  <b>
                    {selected.shop} · {dateLabel(selected.date)}
                  </b>
                  <p>
                    {t('Saved')} {new Date(selected.closedAt).toLocaleString()}
                  </p>
                  <ReportView day={selected.day} />
                  <EditLog day={selected.day} />
                  {selected.day.corrections?.map((c) => (
                    <p key={c.checkedAt}>
                      {t('Confirmed Cash → UPI ·')} {c.title} · {c.time} ·{' '}
                      {money(c.amount)}
                    </p>
                  ))}
                  {selected.note && <p>{selected.note}</p>}
                  {selected.reopened && (
                    <p>
                      {t('Reopened ·')} {selected.reopened}
                    </p>
                  )}
                  <button
                    type="button"
                    className="primary"
                    onClick={() => download(selected)}
                  >
                    <Download />
                    {t('Download report')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDate(selected.date)
                      go(0)
                    }}
                  >
                    {t('Open day')}
                    <ArrowRight />
                  </button>
                </>
              )}
              {modal === 'Switch shop' && (
                <>
                  <p>
                    {t(
                      'Sample data and your own entries stay separate. Both are stored in this browser on this device.',
                    )}
                  </p>
                  <button
                    type="button"
                    className="primary"
                    onClick={changeStore}
                  >
                    <Store />
                    {t('Switch to')}{' '}
                    {demo ? state.personal.name : state.demo.name}
                  </button>
                </>
              )}
              {modal === 'Reset demo' && demo && (
                <p>
                  {t(
                    'Replace all demo entries and reports with the original sample? Your personal shop will stay unchanged.',
                  )}
                </p>
              )}
              {modal === 'Settings' && (
                <>
                  <label>
                    {local(
                      'Hide cash hints below (₹)',
                      'इससे कम नकद अंतर पर सुझाव छिपाएँ (₹)',
                    )}
                    <input
                      name="limit"
                      inputMode="decimal"
                      defaultValue={amountText(book.quietBelow ?? 0)}
                    />
                  </label>
                  <label>
                    {t('Shop name')}
                    <input
                      name="name"
                      maxLength={32}
                      required
                      defaultValue={book.name}
                    />
                  </label>
                  <p>
                    {demo ? t('You are editing the demo shop.') + ' ' : ''}
                    {t(
                      'Records stay in this browser. Clearing site data can remove them. Download reports from Close history to keep a copy.',
                    )}
                  </p>
                  {!demo && (
                    <button
                      type="button"
                      className="outline"
                      onClick={() => open('Shop backup')}
                    >
                      {t('Backup and restore')}
                    </button>
                  )}
                  <button
                    className="link"
                    type="button"
                    onClick={() => open('Switch shop')}
                  >
                    {t('Switch shop')}
                    <ArrowRight />
                  </button>
                  {demo && (
                    <button
                      type="button"
                      className="link"
                      onClick={() => open('Reset demo')}
                    >
                      {t('Reset demo')}
                    </button>
                  )}
                </>
              )}
              {modal === 'Guide' && (
                <>
                  <b>{t('Working offline')}</b>
                  <p>
                    {t(
                      'The website needs internet to open or reload. You can keep working while it stays open. To start offline, extract the release ZIP and open index.html in Chrome. The website and file have separate books. Back up My shop before switching.',
                    )}
                  </p>
                  <b>{t('1. Set the opening cash')}</b>
                  <p>
                    {t(
                      'Use the pencil in Day summary to enter the float you started with.',
                    )}
                  </p>
                  <b>{t('2. Record the day')}</b>
                  <p>
                    {t(
                      'Expected balance equals opening cash plus paid sales and credit collections, less expenses. Credit sales remain separate until paid.',
                    )}
                  </p>
                  <p>
                    {local(
                      'Drawer transfers change cash only. Refunds reduce paid sales or customer dues.',
                      'गल्ले में जमा और निकासी सिर्फ़ नकद बदलती हैं। वापसी से बिक्री या उधार घटता है।',
                    )}
                  </p>
                  <b>{t('3. Compare both channels')}</b>
                  <p>
                    {t(
                      'Enter all cash in the drawer and the net UPI amount for the day. Choose Check UPI to compare a CSV or try sample receipts in the demo. Tap an entry in Transactions to edit it.',
                    )}
                  </p>
                  <b>{t('4. Close and download')}</b>
                  <p>
                    {t(
                      'Add a note for any difference. Save your report from Close history. Data stays in this browser.',
                    )}
                  </p>
                  <b>{t('5. Owner desk')}</b>
                  <p>
                    {t(
                      'Three offline agents guide the selected close, track unresolved days and flag new issues for the owner. They run while Tillwise is open. Alerts stay in this shop on this device. Reading one leaves balances and reports unchanged.',
                    )}
                  </p>
                </>
              )}
              {error && (
                <p className="short" role="alert">
                  {t(error)}
                </p>
              )}
              {![
                'Customer khata',
                'Trading summary',
                'Item details',
                'Guide',
                'Check UPI',
                'Review difference',
                'Edit history',
                'Receipt discrepancies',
                'Switch shop',
                'Closing report',
              ].includes(modal) &&
                !(isEntry && day.locked) && (
                  <footer className="row">
                    {isEntry && entry && (
                      <button
                        type="button"
                        aria-label={t('Delete entry')}
                        className="short"
                        onClick={() => open('Delete entry')}
                      >
                        <Trash2 />
                      </button>
                    )}
                    <button type="button" onClick={() => open()}>
                      {t('Cancel')}
                    </button>
                    <button
                      className={
                        'primary ' +
                        (['Delete entry', 'Reset demo'].includes(modal)
                          ? 'danger'
                          : '')
                      }
                    >
                      {t(
                        modal === 'Close day' ||
                          modal === 'Reset demo' ||
                          modal === 'Reopen day' ||
                          modal === 'Delete entry'
                          ? modal
                          : isEntry
                            ? 'Save entry'
                            : modal === 'Cash calculator'
                              ? 'Use total'
                              : 'Save',
                      )}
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

const root = createRoot(document.getElementById('root')!)
function renderApp() {
  document.documentElement.lang = language
  root.render(<App />)
}
renderApp()
