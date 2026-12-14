import { describe, expect, it } from 'vitest'
import type { Approval } from '../api/types'
import { dueLabel } from './approvals'

const open = (due_on: string) => ({ status: 'open', due_on }) as Approval

describe('dueLabel', () => {
  it('counts whole days in Nairobi', () => {
    expect(dueLabel(open('2026-12-20'), '2026-12-14')).toBe('Due in 6 days')
    expect(dueLabel(open('2026-12-15'), '2026-12-14')).toBe('Due in 1 day')
    expect(dueLabel(open('2026-12-14'), '2026-12-14')).toBe('Due today')
    expect(dueLabel(open('2026-12-13'), '2026-12-14')).toBe('1 day overdue')
    expect(dueLabel(open('2026-11-30'), '2026-12-14')).toBe('14 days overdue')
  })
})
