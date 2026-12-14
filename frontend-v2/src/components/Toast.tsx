import { CircleAlert, CircleCheck, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { cx } from '../lib/cx'
import { ToastContext, type ToastApi, type ToastTone } from './toast-context'

interface ToastItem {
  id: number
  tone: ToastTone
  message: ReactNode
}

const DURATION = { success: 4000, info: 5000, error: 8000 }

/** Mount once at the root. Screens call `useToast().success(...)` after an action. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const nextId = useRef(1)
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>())

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id)
    if (timer) clearTimeout(timer)
    timers.current.delete(id)
    setItems((current) => current.filter((item) => item.id !== id))
  }, [])

  const push = useCallback(
    (tone: ToastTone, message: ReactNode) => {
      const id = nextId.current++
      setItems((current) => [...current.slice(-2), { id, tone, message }])
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), DURATION[tone]),
      )
    },
    [dismiss],
  )

  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach(clearTimeout)
  }, [])

  const api = useMemo<ToastApi>(
    () => ({ success: (m) => push('success', m), error: (m) => push('error', m), info: (m) => push('info', m), dismiss }),
    [push, dismiss],
  )

  return (
    <ToastContext.Provider value={api}>
      {children}
      {/* Top of the screen, where the thumb is not, so a toast never covers the action button. */}
      <div className="pointer-events-none fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-[70] mx-auto flex max-w-md flex-col gap-2" aria-live="polite">
        {items.map((item) => (
          <div
            key={item.id}
            role={item.tone === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto flex items-start gap-3 rounded-2xl bg-plum px-4 py-3 text-white shadow-xl animate-fade-in"
          >
            <span className={cx('mt-0.5 shrink-0', item.tone === 'error' ? 'text-red-300' : 'text-emerald-300')}>
              {item.tone === 'error' ? <CircleAlert className="size-5" /> : <CircleCheck className="size-5" />}
            </span>
            <div className="min-w-0 flex-1 text-[15px] leading-snug">{item.message}</div>
            <button type="button" onClick={() => dismiss(item.id)} aria-label="Dismiss" className="-my-1 -mr-2 grid size-9 shrink-0 place-items-center rounded-full text-white/70 active:bg-white/10">
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
