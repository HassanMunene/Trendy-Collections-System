import { queryOptions } from '@tanstack/react-query'
import { api } from '../api/endpoints'
import type { Sale } from '../api/types'

export const dayBookQuery = (date: string) => queryOptions({ queryKey: ['day-book', date], queryFn: () => api.dayBook(date) })

export const saleQuery = (id: number) => queryOptions({ queryKey: ['sale', id], queryFn: () => api.sale(id) })

export const saleName = (s: Sale) => (s.customer ? s.customer.name : s.customer_name || 'Walk-in customer')

/** "Cash + Send money" */
export const paymentMethodsOf = (s: Sale) => [...new Set((s.payments ?? []).map((p) => p.method_label))].join(' + ') || 'No payment'
