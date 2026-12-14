import { useSyncExternalStore } from 'react'

// Same breakpoint as Tailwind's `md`, where the laptop layout starts.
const LAPTOP = '(min-width: 768px)'

/**
 * Receipts are printed from the counter computer. Phones have no receipt printer, and a phone's
 * print screen would only offer "Save as PDF", so they don't get the button.
 */
export function useCanPrintReceipts(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(LAPTOP)
      query.addEventListener('change', onChange)
      return () => query.removeEventListener('change', onChange)
    },
    () => window.matchMedia(LAPTOP).matches,
  )
}
