import { useSyncExternalStore } from 'react'

/** Laptop width: where the shell switches to a side rail and split views show two panes. */
export const WIDE_QUERY = '(min-width: 1024px)'

export function useWide(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(WIDE_QUERY)
      query.addEventListener('change', onChange)
      return () => query.removeEventListener('change', onChange)
    },
    () => window.matchMedia(WIDE_QUERY).matches,
  )
}
