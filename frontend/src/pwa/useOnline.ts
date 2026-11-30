import { useSyncExternalStore } from 'react'

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)
  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}

const getSnapshot = () => navigator.onLine

/** False only when the phone has no connection at all. Wi-Fi without internet still counts as "online". */
export function useOnline() {
  return useSyncExternalStore(subscribe, getSnapshot)
}
