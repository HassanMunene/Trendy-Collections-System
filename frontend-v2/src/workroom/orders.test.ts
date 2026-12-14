import { describe, expect, it } from 'vitest'
import type { Order } from '../api/types'
import { orderDueLabel } from './orders'

const due = (due_on: string, status: Order['status'] = 'taken') => ({ status, due_on }) as Order

describe('orderDueLabel', () => {
  it('says how late or how soon', () => {
    expect(orderDueLabel(due('2026-12-14'), '2026-12-14')).toBe('Due today')
    expect(orderDueLabel(due('2026-12-15'), '2026-12-14')).toBe('Due tomorrow')
    expect(orderDueLabel(due('2026-12-12', 'in_work'), '2026-12-14')).toBe('2 days late')
    expect(orderDueLabel(due('2026-12-13'), '2026-12-14')).toBe('1 day late')
  })
})
