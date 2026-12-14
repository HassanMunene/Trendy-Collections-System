// These two placeholders are replaced at build time by the plugin in vite.config.ts.
// VERSION  → e.g. "922ac261"  (changes whenever any file changes)
// PRECACHE → e.g. ["/index.html", "/assets/index-3i-nSt9t.js", ...]
const VERSION = __VERSION__
const PRECACHE = __PRECACHE__

// One cache per version. Phase 4 deletes the old ones.
const SHELL_CACHE = `trendy-shell-${VERSION}`

// Paths that must always come live from the server (rule 3 below).
const NETWORK_ONLY = ['/api/', '/sanctum/', '/storage/']

self.addEventListener('install', (event) => {
    console.log(`[sw ${VERSION}] install: caching ${PRECACHE.length} files`)

    event.waitUntil(
        caches.open(SHELL_CACHE).then((cache) =>
            cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' }))),
        ),
    )
})

self.addEventListener('activate', (event) => {
    console.log(`[sw ${VERSION}] activate`)

    event.waitUntil(
        (async () => {
            // Delete caches from previous versions so the phone doesn't fill up.
            // (Done here, not in install: during install the old worker is still serving from them.)
            const names = await caches.keys()
            await Promise.all(
                names
                    .filter((name) => name.startsWith('trendy-') && name !== SHELL_CACHE)
                    .map((name) => caches.delete(name)),
            )
            // Start controlling open pages now (matters on the very first install).
            await self.clients.claim()
        })(),
    )
})

// The page sends this when the user taps "Refresh" on the update banner.
// We never skip waiting on our own: switching mid-sale could wipe a half-filled form.
self.addEventListener('message', (event) => {
    if (event.data === 'SKIP_WAITING') self.skipWaiting()
})

// Routing table: the first matching rule wins. A plain `return` (no respondWith)
// means "not mine": the browser handles the request normally, i.e. over the network.
self.addEventListener('fetch', (event) => {
    const request = event.request
    const url = new URL(request.url)

    // 1. Only GET requests can be answered from a cache. Never touch a sale being posted.
    if (request.method !== 'GET') return

    // 2. Requests to other websites are not ours.
    if (url.origin !== self.location.origin) return

    // 3. Live data (and uploaded photos): network only. Checked before rule 4 so that
    //    opening /storage/... in a tab gets the photo, not the app's "Not found" page.
    if (url.pathname === '/up' || NETWORK_ONLY.some((prefix) => url.pathname.startsWith(prefix))) return

    // 4. Opening a page (/sell, /rolls/12, /?sale=5...): always the cached app shell;
    //    React Router then shows the right page. Instant even on weak signal.
    if (request.mode === 'navigate') {
        event.respondWith(appShell(request))
        return
    }

    // 5. A file saved at install time (hashed JS/CSS, icons, manifest).
    if (PRECACHE.includes(url.pathname)) {
        event.respondWith(cacheFirst(request))
        return
    }

    // 6. Anything else: let the browser handle it normally.
})

// The saved index.html. If somehow it isn't there, fall back to the network.
async function appShell(request) {
    const cached = await caches.match('/index.html', { cacheName: SHELL_CACHE })
    return cached ?? fetch(request)
}

// The saved copy if we have it, otherwise the network.
async function cacheFirst(request) {
    const cached = await caches.match(request, { cacheName: SHELL_CACHE })
    return cached ?? fetch(request)
}
