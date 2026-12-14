import { Link, Outlet, useLocation } from '@tanstack/react-router'
import type { CSSProperties } from 'react'
import { useIdleLogout } from '../auth/useIdleLogout'
import { useLivePermissions } from '../auth/useLivePermissions'
import { useCurrentUser } from '../auth/useMe'
import { Avatar } from '../components/Avatar'
import { cx } from '../lib/cx'
import { isInSection, phoneTabs, sectionsFor, type Section } from './navigation'
import { useWide } from './useWide'

/**
 * The signed-in frame. Phone: the screen, with the tab bar along the bottom. Laptop: a side
 * rail with every section, and the screen beside it. Screens never know which one they're in;
 * they read --bottom-inset to keep pinned actions above the tab bar.
 */
export function AppShell() {
  const me = useCurrentUser()
  useIdleLogout(me.session_lifetime_seconds)
  useLivePermissions()
  const wide = useWide()
  const pathname = useLocation({ select: (l) => l.pathname })
  const sections = sectionsFor(me.permissions)

  if (wide) {
    return (
      <div className="flex h-dvh" style={{ '--bottom-inset': '0px', '--bottom-overhang': '0px' } as CSSProperties}>
        <Rail sections={sections} pathname={pathname} />
        <div className="min-w-0 flex-1 overflow-y-auto">
          <Outlet />
        </div>
      </div>
    )
  }

  return (
    // --bottom-overhang: how far the raised Sell button rises above the tab bar.
    <div
      className="flex min-h-dvh flex-col pb-[var(--bottom-inset)]"
      style={{ '--bottom-inset': 'calc(var(--spacing-tabbar) + env(safe-area-inset-bottom))', '--bottom-overhang': '1.5rem' } as CSSProperties}>
      <Outlet />
      <TabBar tabs={phoneTabs(sections)} pathname={pathname} />
    </div>
  )
}

function TabBar({ tabs, pathname }: { tabs: Section[]; pathname: string }) {
  // Screens reached from More (Customers, Reports…) keep More lit, so you know where you are.
  const current = tabs.find((t) => t.key !== 'more' && isInSection(t, pathname))
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line-soft bg-white pb-[env(safe-area-inset-bottom)]">
      <div className="grid h-tabbar items-stretch" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map((tab) => {
          const active = current ? tab === current : tab.key === 'more'
          const Icon = tab.icon
          if (tab.key === 'sell') {
            return (
              <Link key={tab.key} to={tab.to} aria-current={active ? 'page' : undefined} className="relative flex flex-col items-center justify-end pb-2 text-[11px] font-bold text-plum">
                <span className={cx('absolute -top-5 grid size-15 place-items-center rounded-full text-white shadow-lg ring-4 ring-white transition active:scale-95', active ? 'bg-rose-dark' : 'bg-rose')}>
                  <Icon className="size-7" strokeWidth={2.2} />
                </span>
                {tab.label}
              </Link>
            )
          }
          return (
            <Link
              key={tab.key}
              to={tab.to}
              aria-current={active ? 'page' : undefined}
              className={cx('flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition active:bg-blush-100', active ? 'text-rose' : 'text-ink-muted')}
            >
              <span className={cx('grid h-7 w-14 place-items-center rounded-full transition', active && 'bg-rose-soft')}>
                <Icon className="size-[22px]" strokeWidth={active ? 2.4 : 2} />
              </span>
              {tab.label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

function Rail({ sections, pathname }: { sections: Section[]; pathname: string }) {
  const me = useCurrentUser()
  return (
    <aside className="flex w-60 shrink-0 flex-col bg-plum px-3 py-5 text-blush-100">
      <Link to="/" className="flex items-center gap-2.5 px-2">
        <img src="/icon.svg" alt="" className="size-9 rounded-xl" />
        <span className="leading-tight">
          <span className="block text-[16px] font-bold text-white">Trendy Collections</span>
          <span className="block text-[11px] font-semibold tracking-widest text-blush-300 uppercase">Shop system</span>
        </span>
      </Link>
      <nav aria-label="Main" className="mt-7 grid content-start gap-1">
        {sections.map((s) => {
          const active = isInSection(s, pathname)
          const Icon = s.icon
          return (
            <Link
              key={s.key}
              to={s.to}
              aria-current={active ? 'page' : undefined}
              className={cx('flex min-h-11 items-center gap-3 rounded-xl px-3 font-semibold transition', active ? 'bg-white/15 text-white' : 'text-blush-300 hover:bg-white/10 hover:text-white')}
            >
              <Icon className="size-5" />
              {s.label}
            </Link>
          )
        })}
      </nav>
      <Link to="/account" className="mt-auto flex items-center gap-2.5 rounded-xl border-t border-white/15 px-2 pt-4 text-[14px]">
        <Avatar name={me.name} url={me.avatar_url} size={36} />
        <span className="min-w-0">
          <span className="block truncate font-semibold text-white">{me.name}</span>
          <span className="block truncate text-blush-300">{me.is_superadmin ? 'Superadmin' : me.role_label}</span>
        </span>
      </Link>
    </aside>
  )
}
