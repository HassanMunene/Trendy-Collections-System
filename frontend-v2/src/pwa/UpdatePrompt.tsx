import { useSyncExternalStore } from 'react'
import { Button } from '../components/ui'
import { applyUpdate, isUpdateReady, subscribe } from './registerSW'

/** Stays until tapped, so an update is never missed, and never reloads in the middle of a sale. */
export function UpdatePrompt() {
  const ready = useSyncExternalStore(subscribe, isUpdateReady)
  if (!ready) return null
  return (
    <div role="status" className="fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-[80] mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-xl">
      <div className="flex-1 text-[14px]">
        <p className="font-semibold text-plum">A new version of Trendy is ready.</p>
        <p className="text-ink-muted">Finish what you're entering, then tap Update.</p>
      </div>
      <Button onClick={applyUpdate} className="min-h-11 px-4">
        Update
      </Button>
    </div>
  )
}
