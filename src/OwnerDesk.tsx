import { useState } from 'react'
import {
  Bell,
  BellRing,
  Check,
  CircleCheck,
  Circle,
  ArrowRight,
  ChevronRight,
  ClipboardCheck,
  ShieldCheck,
} from 'lucide-react'
import type { closingAgent, alertAgent, TrackedDay } from './agents'

type Desk = {
  inbox: ReturnType<typeof alertAgent>
  plan: ReturnType<typeof closingAgent>
  date: string
  dateLabel: (date: string) => string
}

export function OwnerNotice({
  inbox,
  plan,
  date,
  dateLabel,
  visit,
}: Desk & { visit: () => void }) {
  const first = inbox.alerts[0]
  return (
    <div aria-live="polite" aria-atomic="true">
      <button
        className={'owner-notice' + (first ? ' attention' : '')}
        onClick={visit}
      >
        <span className="owner-symbol">
          {inbox.unread ? <BellRing /> : <Bell />}
        </span>
        <span className="owner-summary">
          <b>Owner desk</b>
          {first && (
            <span className="owner-count">
              {inbox.unread
                ? inbox.unread + ' new'
                : inbox.alerts.length + ' tracked'}
            </span>
          )}
          <span className="owner-detail">
            {first
              ? (first.date === date ? '' : dateLabel(first.date) + ' · ') +
                first.issues.join(' · ')
              : 'Closing checklist · ' + plan.label}
          </span>
        </span>
        <ChevronRight />
      </button>
    </div>
  )
}

type Props = Desk & {
  openDay: (key: string) => void
  start: (action: string) => void
  acknowledge: (item: TrackedDay) => void
}

export function OwnerDesk({
  inbox,
  plan,
  date,
  dateLabel,
  openDay,
  start,
  acknowledge,
}: Props) {
  const [error, setError] = useState('')
  return (
    <div className="owner-grid">
      <section className="card owner-alerts">
        <header>
          <h2 className="row">
            <Bell /> Owner alerts
          </h2>
          <span role="status" className="owner-count">
            {inbox.unread} unread
          </span>
        </header>
        <p className="owner-intro">
          One alert per day in this shop. Read alerts stay here until the issue
          clears.
        </p>
        {error && (
          <p className="short owner-intro" role="alert">
            {error}
          </p>
        )}
        {!inbox.alerts.length && (
          <div className="owner-clear">
            <CircleCheck />
            <b>No outstanding alerts</b>
            <p>
              Differences, unverified receipts and unfinished past days will
              appear here.
            </p>
          </div>
        )}
        {inbox.alerts.map((item) => (
          <article className="owner-item" key={item.date}>
            <div className="spread">
              <b>{dateLabel(item.date)}</b>
              <span className={'owner-state ' + item.status}>
                {item.status === 'overdue'
                  ? 'Overdue'
                  : item.status === 'closed'
                    ? 'Closed with issues'
                    : 'Open'}
              </span>
            </div>
            <ul>
              {item.issues.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
            <div className="spread">
              <button className="link" onClick={() => openDay(item.date)}>
                Open day <ArrowRight />
              </button>
              {item.read ? (
                <span className="row muted">
                  <Check />
                  Read
                </span>
              ) : (
                <button
                  className="owner-read"
                  onClick={() => {
                    try {
                      acknowledge(item)
                      setError('')
                    } catch {
                      setError(
                        'Could not mark the alert as read. Check browser storage space.',
                      )
                    }
                  }}
                >
                  Mark as read
                </button>
              )}
            </div>
          </article>
        ))}
      </section>
      <section className="card owner-plan">
        <header>
          <h2 className="row">
            <ClipboardCheck /> Closing checklist
          </h2>
        </header>
        <button className="link" onClick={() => openDay(date)}>
          {dateLabel(date)} <ChevronRight />
        </button>
        <ul>
          {plan.checks.map((check) => (
            <li className="row" key={check.label}>
              {check.done ? (
                <CircleCheck className="positive" aria-label="Done" />
              ) : (
                <Circle aria-label="Pending" />
              )}
              {check.label}
            </li>
          ))}
        </ul>
        <p>{plan.receipts}</p>
        <button className="primary" onClick={() => start(plan.action)}>
          {plan.label} <ArrowRight />
        </button>
        <p className="owner-local">
          <ShieldCheck /> Offline checks run in this app. Only you can change
          entries or close a day.
        </p>
      </section>
    </div>
  )
}
