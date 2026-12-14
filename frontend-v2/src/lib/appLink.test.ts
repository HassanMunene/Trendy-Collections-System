import { describe, expect, it } from 'vitest'
import { appLink } from './appLink'

describe('appLink', () => {
  it('opens a sale from the day book', () => {
    expect(appLink('/day-book?date=2026-12-13&sale=42')).toBe('/day-book/sales/42?date=2026-12-13')
    expect(appLink('/day-book?date=2026-12-13')).toBe('/day-book?date=2026-12-13')
  })

  it('sends screens not rebuilt yet to their section', () => {
    expect(appLink('/orders?order=3')).toBe('/workroom/orders/3')
    expect(appLink('/orders?show=ready')).toBe('/workroom?show=ready')
    expect(appLink('/approvals?approval=9')).toBe('/customers/approvals/9')
    expect(appLink('/approvals')).toBe('/customers?tab=approvals')
    expect(appLink('/products?show=low')).toBe('/stock?show=low')
    expect(appLink('/rolls?low=1')).toBe('/stock?tab=fabric&show=low')
    expect(appLink('/something-else')).toBe('/')
  })
})
