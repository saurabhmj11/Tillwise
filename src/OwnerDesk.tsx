import { t } from './language'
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
          <b>{t('Owner desk')}</b>
          {first && (
            <span className="owner-count">
              {inbox.unread
                ? inbox.unread + ' ' + t('new')
                : inbox.alerts.length + ' ' + t('tracked')}
            </span>
          )}
          <span className="owner-detail">
            {first
              ? (first.date === date ? '' : dateLabel(first.date) + ' · ') +
                first.issues.map(t).join(' · ')
              : t('Closing checklist') + ' · ' + t(plan.label)}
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
            <Bell /> {t('Owner alerts')}
          </h2>
          <span role="status" className="owner-count">
            {inbox.unread} {t('unread')}
          </span>
        </header>
        <p className="owner-intro">
          {t(
            'One alert per day in this shop. Read alerts stay here until the issue clears.',
          )}
        </p>
        {error && (
          <p className="short owner-intro" role="alert">
            {t(error)}
          </p>
        )}
        {!inbox.alerts.length && (
          <div className="owner-clear">
            <CircleCheck />
            <b>{t('No outstanding alerts')}</b>
            <p>
              {t(
                'Differences, unverified receipts and unfinished past days will appear here.',
              )}
            </p>
          </div>
        )}
        {inbox.alerts.map((item) => (
          <article className="owner-item" key={item.date}>
            <div className="spread">
              <b>{dateLabel(item.date)}</b>
              <span className={'owner-state ' + item.status}>
                {t(
                  item.status === 'overdue'
                    ? 'Overdue'
                    : item.status === 'closed'
                      ? 'Closed with issues'
                      : 'Open',
                )}
              </span>
            </div>
            <ul>
              {item.issues.map((reason) => (
                <li key={reason}>{t(reason)}</li>
              ))}
            </ul>
            <div className="spread">
              <button className="link" onClick={() => openDay(item.date)}>
                {t('Open day')} <ArrowRight />
              </button>
              {item.read ? (
                <span className="row muted">
                  <Check />
                  {t('Read')}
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
                  {t('Mark as read')}
                </button>
              )}
            </div>
          </article>
        ))}
      </section>
      <section className="card owner-plan">
        <header>
          <h2 className="row">
            <ClipboardCheck /> {t('Closing checklist')}
          </h2>
        </header>
        <button className="link" onClick={() => openDay(date)}>
          {dateLabel(date)} <ChevronRight />
        </button>
        <ul>
          {plan.checks.map((check) => (
            <li className="row" key={check.label}>
              {check.done ? (
                <CircleCheck className="positive" aria-label={t('Done')} />
              ) : (
                <Circle aria-label={t('Pending')} />
              )}
              {t(check.label)}
            </li>
          ))}
        </ul>
        <p>{t(plan.receipts)}</p>
        <button className="primary" onClick={() => start(plan.action)}>
          {t(plan.label)} <ArrowRight />
        </button>
        <p className="owner-local">
          <ShieldCheck />{' '}
          {t(
            'Offline checks run in this app. Only you can change entries or close a day.',
          )}
        </p>
      </section>
    </div>
  )
}
