// Registers the service worker and keeps track of whether a new version is ready.
// React reads that through useSyncExternalStore in UpdatePrompt.tsx.

type Listener = () => void

let updateReady = false
let waitingWorker: ServiceWorker | null = null
let refreshRequested = false
const listeners = new Set<Listener>()

function markUpdateReady(worker: ServiceWorker | null) {
  waitingWorker = worker
  updateReady = true
  listeners.forEach((listener) => listener())
}

/** For useSyncExternalStore: React calls this to be told when updateReady changes. */
export function subscribe(listener: Listener) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function isUpdateReady() {
  return updateReady
}

/** Called when the user taps "Refresh". */
export function applyUpdate() {
  refreshRequested = true
  if (waitingWorker) waitingWorker.postMessage('SKIP_WAITING') // → controllerchange → reload below
  else window.location.reload() // another tab already switched workers; just reload
}

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return

  // Was this page loaded under a worker? If not, the next controller is the first install, not an update.
  const hadController = navigator.serviceWorker.controller !== null

  // Fires when a different worker takes control of this page.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshRequested) window.location.reload() // we asked for it: show the new version
    else if (hadController) markUpdateReady(null) // another tab updated: ask, don't force
  })

  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js')

      // An update may have downloaded during an earlier visit and be waiting already.
      if (registration.waiting && navigator.serviceWorker.controller) markUpdateReady(registration.waiting)

      // A new version starts downloading...
      registration.addEventListener('updatefound', () => {
        const incoming = registration.installing
        if (!incoming) return
        incoming.addEventListener('statechange', () => {
          // ...and finishes. With an existing controller, that's an update waiting its turn.
          if (incoming.state === 'installed' && navigator.serviceWorker.controller) markUpdateReady(incoming)
        })
      })

      // Shop phones leave the app open for days: check for a new version each time it comes back on screen.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') registration.update().catch(() => {}) // offline: try next time
      })
    } catch (error) {
      console.error('[app] service worker registration failed', error)
    }
  })
}
