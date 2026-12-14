import type { Approval } from '../api/types'
import { todayInNairobi } from '../day-book/dates'
import { formatDate } from '../lib/units'

export const APPROVALS_KEY = ['approvals'] as const

const dayNumber = (date: string) => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) / 86_400_000

/** "Due in 3 days", "Due today", "2 days overdue", or when it was settled. */
export function dueLabel(a: Approval, today = todayInNairobi()): string {
  if (a.status === 'closed') return `Settled ${formatDate(a.closed_at)}`
  const days = dayNumber(a.due_on) - dayNumber(today)
  if (days < 0) return `${-days} ${days === -1 ? 'day' : 'days'} overdue`
  if (days === 0) return 'Due today'
  return `Due in ${days} ${days === 1 ? 'day' : 'days'}`
}

/** What is still out with the shop, e.g. "3 × Grey curtain, 2 × Cream sheer". */
export function approvalSummary(a: Approval): string {
  return (a.lines ?? [])
    .filter((l) => a.status === 'closed' || l.outstanding > 0)
    .map((l) => `${a.status === 'closed' ? l.quantity_out : l.outstanding} × ${l.name}`)
    .join(', ')
}
