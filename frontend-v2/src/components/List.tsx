import { Link, type LinkProps } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { cx } from '../lib/cx'

/**
 * Grouped list, the way phone apps show records: a white rounded block of rows with hairlines
 * between them, and an optional small heading above it.
 */
export function ListSection({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('mb-5', className)}>
      {(title || action) && (
        <div className="mb-2 flex min-h-6 items-end justify-between gap-3 px-1">
          {title && <h2 className="text-[13px] font-bold tracking-wide text-ink-muted uppercase">{title}</h2>}
          {action}
        </div>
      )}
      <div className="divide-y divide-line-soft overflow-hidden rounded-2xl bg-white">{children}</div>
    </section>
  )
}

interface RowContent {
  /** Icon, avatar or swatch on the left. */
  leading?: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  /** Amount, count or pill on the right. */
  trailing?: ReactNode
  /** Show the chevron that says "this opens something". Default: on for links and buttons. */
  chevron?: boolean
  muted?: boolean
}

function Content({ leading, title, subtitle, trailing, chevron, muted }: RowContent) {
  return (
    <>
      {leading && <span className="shrink-0">{leading}</span>}
      <span className={cx('min-w-0 flex-1', muted && 'opacity-55')}>
        <span className="block truncate text-[16px] font-semibold text-plum">{title}</span>
        {subtitle && <span className="mt-0.5 block truncate text-[13px] text-ink-muted">{subtitle}</span>}
      </span>
      {trailing && <span className="shrink-0 text-right">{trailing}</span>}
      {chevron && <ChevronRight className="size-5 shrink-0 text-ink-faint" aria-hidden />}
    </>
  )
}

const rowClass = 'flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-left'

/** A row that opens another screen. */
export function LinkRow({ chevron = true, className, ...props }: RowContent & Omit<LinkProps, 'title' | 'children'> & { className?: string }) {
  const { leading, title, subtitle, trailing, muted, ...link } = props
  return (
    <Link
      {...link}
      className={cx(rowClass, 'transition active:bg-blush-100', className)}
      activeProps={{ className: 'bg-rose-soft' }}
      activeOptions={{ exact: false, includeSearch: false }}
    >
      <Content {...{ leading, title, subtitle, trailing, muted, chevron }} />
    </Link>
  )
}

/** A row that does something on this screen (opens a sheet, toggles). */
export function ButtonRow({ chevron = true, onClick, disabled, className, ...content }: RowContent & { onClick: () => void; disabled?: boolean; className?: string }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={cx(rowClass, 'transition active:bg-blush-100 disabled:cursor-not-allowed', className)}>
      <Content {...content} chevron={chevron} />
    </button>
  )
}

/** A row that only shows information. */
export function InfoRow({ className, ...content }: RowContent & { className?: string }) {
  return (
    <div className={cx(rowClass, className)}>
      <Content {...content} chevron={false} />
    </div>
  )
}

/** Label on the left, value on the right: details of one record. */
export function DetailRow({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-13 items-center justify-between gap-4 px-4 py-2.5">
      <span className="shrink-0 text-[15px] text-ink-muted">{label}</span>
      <span className="min-w-0 text-right text-[15px] font-semibold break-words text-ink">{children}</span>
    </div>
  )
}

/** Round icon tile for the leading slot. */
export function RowIcon({ children, tone = 'plum' }: { children: ReactNode; tone?: 'plum' | 'rose' | 'success' | 'warn' | 'danger' }) {
  const tones = {
    plum: 'bg-blush-200 text-plum',
    rose: 'bg-rose-soft text-rose-dark',
    success: 'bg-success-soft text-success',
    warn: 'bg-warn-soft text-warn',
    danger: 'bg-danger-soft text-danger',
  }
  return <span className={cx('grid size-11 place-items-center rounded-full', tones[tone])}>{children}</span>
}
