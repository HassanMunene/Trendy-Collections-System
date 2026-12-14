import type { QueryClient } from '@tanstack/react-query'
import type { Order } from '../api/types'
import { todayInNairobi } from '../day-book/dates'
import { CUSTOMERS_KEY, PRODUCTS_KEY } from '../lib/useCatalogue'
import { formatDate } from '../lib/units'

export const ORDERS_KEY = ['orders'] as const

export const STATUS_TONE: Record<Order['status'], 'default' | 'warn' | 'muted' | 'success'> = {
  taken: 'default',
  in_work: 'default',
  ready: 'success',
  collected: 'muted',
  cancelled: 'muted',
}

const dayNumber = (date: string) => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) / 86_400_000

/** "Due 21 Dec", "Due today", "2 days late", "Ready since…", "Collected…". */
export function orderDueLabel(o: Order, today = todayInNairobi()): string {
  if (o.status === 'collected') return `Collected ${formatDate(o.collected_at)}`
  if (o.status === 'cancelled') return `Cancelled ${formatDate(o.cancelled_at)}`
  if (o.status === 'ready') return `Ready since ${formatDate(o.ready_at)}`
  const days = dayNumber(o.due_on) - dayNumber(today)
  if (days < 0) return `${-days} ${days === -1 ? 'day' : 'days'} late`
  if (days === 0) return 'Due today'
  if (days === 1) return 'Due tomorrow'
  return `Due ${formatDate(o.due_on)}`
}

export const orderSummary = (o: Order) => o.lines?.map((l) => l.description).join(', ') ?? ''

/** An order changes money, the shelf, the rolls and what customers owe. */
export function refreshAfterOrder(qc: QueryClient) {
  for (const queryKey of [ORDERS_KEY, PRODUCTS_KEY, CUSTOMERS_KEY, ['rolls'], ['roll'], ['stock-item'], ['day-book'], ['dashboard']]) void qc.invalidateQueries({ queryKey: [...queryKey] })
}
