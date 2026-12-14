import { describe, expect, it } from 'vitest'
import { dayLabel, isDate, shiftDate } from './dates'

describe('day book dates', () => {
  it('moves across months and years', () => {
    expect(shiftDate('2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftDate('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('names nearby days', () => {
    expect(dayLabel('2026-12-14', '2026-12-14')).toBe('Today')
    expect(dayLabel('2026-12-13', '2026-12-14')).toBe('Yesterday')
    expect(dayLabel('2026-12-12', '2026-12-14')).toMatch(/12/)
  })

  it('only accepts a plain date from the address bar', () => {
    expect(isDate('2026-12-14')).toBe(true)
    expect(isDate('2026-12-14T00:00')).toBe(false)
    expect(isDate(20261214)).toBe(false)
  })
})
