import { useOnline } from './useOnline'

/** A slim strip in the header while the phone has no connection. */
export function OfflineBanner() {
  const online = useOnline()
  if (online) return null
  return (
    <div role="status" className="border-b border-amber-500 bg-amber-50 px-4 py-1.5 text-center text-sm font-semibold text-ink">
      You're offline. Nothing can be saved until the connection is back.
    </div>
  )
}
