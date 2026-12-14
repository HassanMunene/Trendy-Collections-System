import { queryOptions } from '@tanstack/react-query'
import { api } from '../api/endpoints'
import type { Opacity } from '../api/types'

export const productQuery = (id: number) => queryOptions({ queryKey: ['stock-item', id], queryFn: () => api.stockItem(id) })
export const fabricQuery = (id: number) => queryOptions({ queryKey: ['fabric', id], queryFn: () => api.fabric(id) })
export const rollQuery = (id: number) => queryOptions({ queryKey: ['roll', id], queryFn: () => api.roll(id) })

export const OPACITY_LABEL: Record<Opacity, string> = {
  '': '',
  sheer: 'Sheer',
  light_filtering: 'Light filtering',
  dim_out: 'Dim-out',
  blackout: 'Blackout',
}

const MOVEMENT_LABEL: Record<string, string> = {
  receipt: 'Received',
  adjustment: 'Count correction',
  cut: 'Cut',
  sale: 'Sold',
  return: 'Returned',
  transfer: 'Moved',
  reversal: 'Sale voided',
  sewing: 'Sewn',
}

export const movementLabel = (kind: string) => MOVEMENT_LABEL[kind] ?? kind.charAt(0).toUpperCase() + kind.slice(1).replace(/_/g, ' ')

/** Everything that changes stock shows up in these lists. */
export const STOCK_KEYS = [['products'], ['stock-item'], ['stock-items'], ['fabrics'], ['fabric'], ['rolls'], ['roll'], ['dashboard']] as const
