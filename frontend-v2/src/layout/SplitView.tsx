import { Outlet, useChildMatches } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { PaneContext } from './pane-context'
import { useWide } from './useWide'

/**
 * A list and the item opened from it.
 *
 * Phone: one screen at a time. The list, or (when a child route like /customers/12 is open)
 * the item, with a back arrow to the list.
 *
 * Laptop: both at once, like a messaging app on a computer. The list keeps its phone width
 * on the left, the opened item fills the rest. Nothing is restyled; the same two phone
 * screens are placed side by side.
 */
export function SplitView({ list, placeholder }: { list: ReactNode; placeholder?: ReactNode }) {
  const wide = useWide()
  const hasDetail = useChildMatches({ select: (m) => m.length > 0 })

  if (!wide) return hasDetail ? <Outlet /> : <>{list}</>

  return (
    <div className="grid h-full grid-cols-[minmax(22rem,26rem)_minmax(0,1fr)]">
      <div className="h-full overflow-y-auto border-r border-line-soft">
        <PaneContext.Provider value={{ besideList: false }}>{list}</PaneContext.Provider>
      </div>
      <div className="h-full overflow-y-auto">
        <PaneContext.Provider value={{ besideList: true }}>
          {hasDetail ? <Outlet /> : (placeholder ?? <div className="grid h-full place-items-center text-ink-faint">Choose one on the left to see it here.</div>)}
        </PaneContext.Provider>
      </div>
    </div>
  )
}
