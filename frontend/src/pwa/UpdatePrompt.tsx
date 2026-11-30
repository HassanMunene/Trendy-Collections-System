import { useSyncExternalStore } from 'react'
import { Button } from '../components/ui'
import { applyUpdate, isUpdateReady, subscribe } from './registerSW'

/** Stays on screen until tapped, so an update is never missed (toasts vanish after a few seconds). */
export function UpdatePrompt() {
  const ready = useSyncExternalStore(subscribe, isUpdateReady)
  if (!ready) return null

  return (
    <div
      role="status"
      className="fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-[80] mx-auto flex max-w-md items-center gap-3 rounded-xl border-l-4 border-plum-300 bg-white px-4 py-3 shadow-[0_10px_30px_#35172326]"
    >
      <div className="flex-1 text-sm text-ink">
        <p className="font-semibold">A new version of Trendy is ready.</p>
        <p className="text-ink-muted">Finish what you're entering, then tap Refresh.</p>
      </div>
      <Button onClick={applyUpdate}>Refresh</Button>
    </div>
  )
}
