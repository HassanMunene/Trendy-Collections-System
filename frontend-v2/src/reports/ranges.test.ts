import { describe, expect, it } from 'vitest'
import { presets } from './ranges'

describe('presets', () => {
  it('starts the week on Monday and knows last month', () => {
    const r = Object.fromEntries(presets('2026-12-16').map((p) => [p.key, [p.from, p.to]]))
    expect(r.week).toEqual(['2026-12-14', '2026-12-16'])
    expect(r.month).toEqual(['2026-12-01', '2026-12-16'])
    expect(r['last-month']).toEqual(['2026-11-01', '2026-11-30'])
    expect(r.year).toEqual(['2026-01-01', '2026-12-16'])
  })
  it('handles January', () => {
    const last = presets('2027-01-05').find((p) => p.key === 'last-month')!
    expect([last.from, last.to]).toEqual(['2026-12-01', '2026-12-31'])
  })
})
