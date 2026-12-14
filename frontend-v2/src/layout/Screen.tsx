import { Link, useRouter } from '@tanstack/react-router'
import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import { OfflineBanner } from '../pwa/OfflineBanner'
import { usePane } from './pane-context'

/**
 * One phone screen: an app bar at the top, the content, and an optional action pinned at the
 * bottom within thumb reach (above the tab bar). Every route renders exactly one Screen.
 *
 * No breakpoints in here or in anything passed to it; see the rule at the top of index.css.
 */
export function Screen({
  title,
  subtitle,
  back,
  actions,
  toolbar,
  bottom,
  flush = false,
  children,
}: {
  title: ReactNode
  subtitle?: ReactNode
  /** Where the back arrow goes. Leave out on top-level screens (the tabs). */
  back?: string
  /** Icon buttons on the right of the app bar. */
  actions?: ReactNode
  /** Pinned under the app bar while the content scrolls: search, segmented control, filters. */
  toolbar?: ReactNode
  /** The screen's main action, pinned above the tab bar. */
  bottom?: ReactNode
  /** No side padding, for edge-to-edge lists. */
  flush?: boolean
  children: ReactNode
}) {
  const pane = usePane()
  const showBack = back !== undefined && !pane.besideList

  return (
    <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col animate-screen-in">
      <header className="sticky top-0 z-20 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <OfflineBanner />
        <div className={cx('flex h-appbar items-center gap-1 pr-2', showBack ? 'pl-1' : 'pl-4')}>
          {showBack && <BackButton to={back} />}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[18px] leading-tight font-bold text-plum">{title}</h1>
            {subtitle && <p className="truncate text-[13px] leading-tight text-ink-muted">{subtitle}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center">{actions}</div>}
        </div>
        {toolbar && <div className="px-4 pb-3">{toolbar}</div>}
        <div className="h-px bg-line-soft" />
      </header>

      <main className={cx('flex-1 pt-4 pb-6', !flush && 'px-4')}>{children}</main>

      {bottom && (
        // --bottom-inset is set by the shell: the tab bar's height on a phone, 0 on a laptop.
        // --bottom-overhang keeps its buttons clear of the raised Sell button on a phone.
        <div className="sticky bottom-[var(--bottom-inset,0px)] z-20 border-t border-line-soft bg-white/95 px-4 pt-3 pb-[calc(0.75rem+var(--bottom-overhang,0px))] backdrop-blur-md">{bottom}</div>
      )}
    </div>
  )
}

function BackButton({ to }: { to: string }) {
  const router = useRouter()
  // Going back in history keeps the list's scroll position and filters; fall back to the
  // given screen when the app was opened straight onto this one.
  const canGoBack = typeof window !== 'undefined' && window.history.length > 1 && router.history.canGoBack()
  return canGoBack ? (
    <button type="button" onClick={() => router.history.back()} aria-label="Back" className="grid size-11 shrink-0 place-items-center rounded-full text-plum active:bg-blush-200">
      <ChevronLeft className="size-7" />
    </button>
  ) : (
    <Link to={to} aria-label="Back" className="grid size-11 shrink-0 place-items-center rounded-full text-plum active:bg-blush-200">
      <ChevronLeft className="size-7" />
    </Link>
  )
}
