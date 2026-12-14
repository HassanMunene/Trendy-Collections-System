import { describe, expect, it } from 'vitest'
import type { AuditEvent } from '../api/types'
import { actionLabel, auditSummary, detailText } from './audit'

const ev = (action: string, details: Record<string, unknown>) => ({ action, details }) as AuditEvent

describe('audit wording', () => {
  it('labels known and unknown actions', () => {
    expect(actionLabel('sale.voided')).toBe('Sale voided')
    expect(actionLabel('widget.made_up')).toBe('Widget made up')
  })
  it('summarises a roll correction and a voided sale', () => {
    expect(auditSummary(ev('roll.adjusted', { before_cm: 4850, after_cm: 4800, reason: 'Re-measured' }))).toBe('48.50 m → 48.00 m · Re-measured')
    expect(auditSummary(ev('sale.voided', { number: 'S00002', total_cents: 520000, reason: 'Wrong price' }))).toBe('S00002 · KES 5,200 · “Wrong price”')
  })
  it('reads metres and shillings in details', () => {
    expect(detailText('length_cm', 250)).toBe('2.50 m')
    expect(detailText('active', false)).toBe('No')
  })
})
