import { useEffect, useId, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { cx } from '../lib/cx'
import { XMarkIcon } from './icons'

/**
 * Short-form panel. A bottom sheet you can drag down on phones; a side panel from md up.
 * Closes on Escape, scrim click or a downward drag, locks page scroll and returns focus
 * to whatever opened it. Callers usually mount it only while open.
 */
export function Drawer({
  open = true,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: {
  open?: boolean
  onClose: () => void
  title: string
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
  size?: 'md' | 'lg'
}) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  // Drag-to-dismiss, phones only. `y` is how far the sheet has been pulled down.
  const [drag, setDrag] = useState({ y: 0, active: false })
  const grabFrom = useRef(0)

  const onGrabStart = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse') return // a mouse user has the close button and Escape
    grabFrom.current = event.clientY
    event.currentTarget.setPointerCapture(event.pointerId)
    setDrag({ y: 0, active: true })
  }
  const onGrabMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.active) return
    setDrag({ y: Math.max(0, event.clientY - grabFrom.current), active: true })
  }
  const onGrabEnd = () => {
    if (!drag.active) return
    const dismiss = drag.y > 96
    setDrag({ y: 0, active: false })
    if (dismiss) onClose()
  }

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // Keep focus on a field that asked for it (autoFocus); otherwise focus the panel itself.
    if (!panelRef.current?.contains(document.activeElement)) panelRef.current?.focus()
    return () => {
      document.body.style.overflow = overflow
      previous?.focus?.()
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-stretch md:justify-end">
      <button
        type="button"
        aria-label="Close panel"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-plum/40 animate-[fade-in_150ms_ease-out] motion-reduce:animate-none"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        style={{
          transform: drag.y > 0 ? `translateY(${drag.y}px)` : undefined,
          transition: drag.active ? 'none' : 'transform 200ms ease-out',
        }}
        className={cx(
          'relative flex max-h-[88dvh] w-full flex-col rounded-t-2xl bg-white shadow-[0_-8px_32px_#3517231f] outline-none',
          'animate-[sheet-in_220ms_ease-out] motion-reduce:animate-none',
          'md:h-dvh md:max-h-none md:rounded-none md:shadow-[-8px_0_32px_#3517231f] md:animate-[drawer-in_180ms_ease-out]',
          size === 'lg' ? 'md:max-w-2xl' : 'md:max-w-xl',
        )}
      >
        {/* Grab area: only the strip itself drags, so the sheet body still scrolls. */}
        <div
          aria-hidden
          onPointerDown={onGrabStart}
          onPointerMove={onGrabMove}
          onPointerUp={onGrabEnd}
          onPointerCancel={onGrabEnd}
          className="flex shrink-0 touch-none justify-center pt-2.5 pb-1 md:hidden"
        >
          <span className="block h-1 w-10 rounded-full bg-line" />
        </div>

        <header className="flex items-start justify-between gap-4 border-b border-line-soft px-4 pt-1 pb-3 md:px-6 md:py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg leading-tight font-semibold text-plum md:font-display md:text-2xl md:font-normal">
              {title}
            </h2>
            {description && <div className="mt-1 text-[13px] leading-relaxed text-ink-muted md:text-sm">{description}</div>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-9 flex-none place-items-center rounded-full text-ink-muted transition hover:bg-blush-200 hover:text-ink active:bg-blush-200 md:rounded-lg"
          >
            <XMarkIcon className="size-5" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-6 md:py-5">{children}</div>

        {footer && (
          <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line-soft bg-blush-50 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-6">
            {footer}
          </footer>
        )}
      </div>
    </div>
  )
}

export default Drawer
