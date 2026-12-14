import type { ReactNode } from 'react'
import { ListSection } from '../components/List'
import { cx } from '../lib/cx'
import { formatDateTime } from '../lib/units'

export interface HistoryEntry {
  id: number
  label: ReactNode
  note: string
  actor?: string
  at: string | null
  change: number
  changeText: string
  afterText: string
}

/** Every change to a roll or product, newest first. History can't be edited or deleted. */
export function History({ entries, title = 'History' }: { entries: HistoryEntry[]; title?: string }) {
  return (
    <ListSection title={title}>
      {entries.length === 0 && <p className="px-4 py-5 text-center text-[14px] text-ink-muted">Nothing yet.</p>}
      {entries.map((m) => (
        <div key={m.id} className="flex items-start gap-3 px-4 py-3">
          <span className={cx('mt-1.5 size-2.5 shrink-0 rounded-full', m.change > 0 ? 'bg-success' : 'bg-rose')} aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold text-plum">{m.label}</p>
            {m.note && <p className="mt-0.5 text-[14px] break-words text-ink-muted">“{m.note}”</p>}
            <p className="mt-0.5 text-[12px] text-ink-muted">
              {m.actor ?? 'Unknown'} · {formatDateTime(m.at)}
            </p>
          </div>
          <div className="tabular shrink-0 text-right">
            <span className={cx('block text-[15px] font-bold', m.change > 0 ? 'text-success' : 'text-rose-dark')}>{m.changeText}</span>
            <span className="block text-[12px] text-ink-muted">left {m.afterText}</span>
          </div>
        </div>
      ))}
    </ListSection>
  )
}
