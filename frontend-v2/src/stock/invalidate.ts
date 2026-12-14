import type { QueryClient } from '@tanstack/react-query'
import { STOCK_KEYS } from './queries'

/** After any stock change, every list and screen that shows stock refreshes. */
export function refreshStock(qc: QueryClient) {
  for (const queryKey of STOCK_KEYS) void qc.invalidateQueries({ queryKey: [...queryKey] })
}
