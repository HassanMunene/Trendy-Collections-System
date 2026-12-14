import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'

/**
 * A bottom sheet: slides up from the bottom of a phone, with the action at the bottom within
 * thumb reach. On a laptop the same sheet shows as a centred dialog (the only laptop rule
 * here; see index.css).
 *
 * Use it for quick tasks that belong to the current screen: pick a customer, set a quantity,
 * take a payment. Anything that deserves its own back button is a screen, not a sheet.
 */
export function Sheet({
  open = true,
  onClose,
  title,
  description,
  footer,
  children,
}: {
  open?: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  footer?: ReactNode
  children: ReactNode
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-plum/40 animate-fade-in" />
        <Dialog.Content
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-3xl bg-blush-100 shadow-2xl animate-sheet-up focus:outline-none lg:inset-x-auto lg:top-1/2 lg:bottom-auto lg:left-1/2 lg:max-h-[85dvh] lg:w-[min(32rem,calc(100vw-4rem))] lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-3xl lg:animate-fade-in"
        >
          <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-line lg:hidden" aria-hidden />
          <div className="flex items-start gap-2 px-5 pt-3 pb-3">
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-[19px] leading-snug font-bold text-plum">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-0.5 text-[14px] text-ink-muted">{description}</Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">{typeof title === 'string' ? title : 'Details'}</Dialog.Description>
              )}
            </div>
            <Dialog.Close aria-label="Close" className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-ink-muted active:bg-blush-200">
              <X className="size-6" />
            </Dialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5">{children}</div>
          {footer && <div className="shrink-0 border-t border-line-soft bg-white px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
