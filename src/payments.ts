import type { Entry } from './ledger.ts'
export function movement(e: Entry) {
  return e.kind === 'Cash in' || e.kind === 'Cash out'
}
export function amounts(e: Entry) {
  if (e.deferred || e.kind === 'Credit sale' || (e.returnOf && e.account))
    return { cash: 0, upi: 0 }
  const sign = e.kind === 'Expense' || e.kind === 'Cash out' ? -1 : 1
  const upi = e.splitUpi ?? (e.channel === 'upi' ? e.amount : 0)
  return { cash: sign * (e.amount - upi) || 0, upi: sign * upi || 0 }
}
export function validPayment(e: Entry) {
  if (
    e.splitUpi !== undefined &&
    (!Number.isSafeInteger(e.splitUpi) ||
      e.splitUpi <= 0 ||
      e.splitUpi >= e.amount ||
      e.channel !== 'cash' ||
      (e.kind !== 'Sale' && !e.returnOf) ||
      e.account)
  )
    return false
  if (
    movement(e) &&
    (e.channel !== 'cash' ||
      e.lines ||
      e.pays ||
      e.deferred ||
      e.returnOf ||
      e.account)
  )
    return false
  if (
    e.dueOn !== undefined &&
    (e.kind !== 'Credit sale' ||
      !e.account ||
      typeof e.dueOn !== 'string' ||
      !/^\d{4}-\d\d-\d\d$/.test(e.dueOn) ||
      !Number.isFinite(Date.parse(e.dueOn)) ||
      new Date(e.dueOn).toISOString().slice(0, 10) !== e.dueOn)
  )
    return false
  return true
}
