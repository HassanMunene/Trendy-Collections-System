import { describe, expect, it } from 'vitest'
import type { Permissions } from '../api/types'
import { isInSection, moreSections, phoneTabs, sectionsFor } from './navigation'

const none: Permissions = {
  manage_staff: false,
  manage_catalogue: false,
  receive_stock: false,
  adjust_stock: false,
  view_costs: false,
  view_audit: false,
  sell: false,
  void_sales: false,
  record_sewing: false,
  take_returns: false,
  record_expenses: false,
  close_day: false,
  view_reports: false,
}
const owner: Permissions = Object.fromEntries(Object.keys(none).map((k) => [k, true])) as unknown as Permissions
const tailor: Permissions = { ...none, record_sewing: true }

const keys = (s: { key: string }[]) => s.map((x) => x.key)

describe('phone tabs', () => {
  it('puts Sell in the middle for someone who sells', () => {
    expect(keys(phoneTabs(sectionsFor(owner)))).toEqual(['home', 'day-book', 'sell', 'stock', 'more'])
  })

  it('moves everything else to More', () => {
    expect(keys(moreSections(sectionsFor(owner)))).toEqual(['customers', 'workroom', 'reports'])
  })

  it('gives a tailor their own work instead of selling', () => {
    expect(keys(phoneTabs(sectionsFor(tailor)))).toEqual(['home', 'stock', 'workroom', 'more'])
    expect(moreSections(sectionsFor(tailor))).toEqual([])
  })
})

describe('isInSection', () => {
  const [home, , , stock] = sectionsFor(owner)
  it('matches Home only on the home screen', () => {
    expect(isInSection(home, '/')).toBe(true)
    expect(isInSection(home, '/stock')).toBe(false)
  })
  it('matches a section and everything under it', () => {
    expect(isInSection(stock, '/stock')).toBe(true)
    expect(isInSection(stock, '/stock/fabrics/12')).toBe(true)
    expect(isInSection(stock, '/stocktake')).toBe(false)
  })
})
