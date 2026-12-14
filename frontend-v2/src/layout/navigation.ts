import { BookOpen, ChartColumn, House, Package, Scissors, ShoppingBag, Users, Ellipsis, type LucideIcon } from 'lucide-react'
import type { LinkProps } from '@tanstack/react-router'
import type { Permissions } from '../api/types'

/**
 * The app's sections. The old app had 17 menu items; these are the places people actually go
 * (docs/10-MOBILE-REBUILD.md, section 3). Each section's own screens live under its path.
 */
export interface Section {
  key: 'home' | 'sell' | 'day-book' | 'stock' | 'customers' | 'workroom' | 'reports' | 'more'
  label: string
  to: NonNullable<LinkProps['to']>
  icon: LucideIcon
  /** Highlighted for any path starting with one of these. */
  paths: string[]
}

const ALL: (Section & { show: (p: Permissions) => boolean })[] = [
  { key: 'home', label: 'Home', to: '/', icon: House, paths: ['/'], show: () => true },
  { key: 'sell', label: 'Sell', to: '/sell', icon: ShoppingBag, paths: ['/sell'], show: (p) => p.sell },
  { key: 'day-book', label: 'Day book', to: '/day-book', icon: BookOpen, paths: ['/day-book'], show: (p) => p.sell },
  { key: 'stock', label: 'Stock', to: '/stock', icon: Package, paths: ['/stock'], show: () => true },
  { key: 'customers', label: 'Customers', to: '/customers', icon: Users, paths: ['/customers'], show: (p) => p.sell },
  { key: 'workroom', label: 'Workroom', to: '/workroom', icon: Scissors, paths: ['/workroom'], show: (p) => p.record_sewing || p.adjust_stock || p.sell },
  { key: 'reports', label: 'Reports', to: '/reports', icon: ChartColumn, paths: ['/reports'], show: (p) => p.view_reports },
  { key: 'more', label: 'More', to: '/more', icon: Ellipsis, paths: ['/more', '/settings', '/account'], show: () => true },
]

export function sectionsFor(permissions: Permissions): Section[] {
  return ALL.filter((s) => s.show(permissions)).map(({ show: _show, ...s }) => s)
}

export function isInSection(section: Section, pathname: string): boolean {
  return section.paths.some((p) => (p === '/' ? pathname === '/' : pathname === p || pathname.startsWith(p + '/')))
}

/**
 * The phone's bottom bar holds five: the four most used for this person, then More. Sell sits
 * in the middle when the person can sell. Everything else is reached from the More screen.
 */
export function phoneTabs(sections: Section[]): Section[] {
  const by = (key: Section['key']) => sections.find((s) => s.key === key)
  const preferred: Section['key'][] = ['home', 'day-book', 'sell', 'stock', 'workroom', 'customers', 'reports']
  const main = preferred.map(by).filter((s): s is Section => Boolean(s)).slice(0, 4)
  return [...main, by('more')!]
}

/** Sections not on the phone's bottom bar, listed on the More screen. */
export function moreSections(sections: Section[]): Section[] {
  const onBar = new Set(phoneTabs(sections).map((s) => s.key))
  return sections.filter((s) => !onBar.has(s.key))
}
