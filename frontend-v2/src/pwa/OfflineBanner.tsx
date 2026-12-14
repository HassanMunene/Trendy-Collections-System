import { WifiOff } from 'lucide-react'
import { useOnline } from './useOnline'

/** A slim strip under the app bar while there is no connection. */
export function OfflineBanner() {
  const online = useOnline()
  if (online) return null
  return (
    <div role="status" className="flex items-center justify-center gap-2 bg-warn-soft px-4 py-1.5 text-[13px] font-semibold text-warn">
      <WifiOff className="size-4" aria-hidden />
      Offline. Nothing can be saved until the connection is back.
    </div>
  )
}
