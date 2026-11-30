# 09 — Turning Trendy into a PWA (by hand)

A step-by-step guide for making the React frontend an installable, offline-tolerant
Progressive Web App **without** `vite-plugin-pwa`, so every moving part is understood.

Work through one phase at a time. Tick the boxes as you go and add notes in the
[Progress log](#progress-log) at the bottom.

---

## Part A — The ideas, in short

**PWA = Website + HTTPS + Manifest + Service Worker.**

| Piece | What it is | Status in this repo |
|---|---|---|
| **HTTPS** | Service workers only run on secure origins (`https://` or `localhost`). | Done: the deployed server already runs on HTTPS |
| **Manifest** | JSON telling the phone the app's name, icon, colours, and to open full-screen. | Done: `frontend/public/manifest.webmanifest` |
| **Service worker** | A JS file the browser runs in the background. It sits between the app and the network and decides, request by request, whether to answer from a saved copy (the cache) or from the internet. | **To build** |

### Caching strategies (the service worker's choices)

- **Cache first:** use the saved copy and only go to the network if there's none. Good for files that never change.
- **Network first:** try the network and fall back to the saved copy when offline.
- **Network only:** always the network, never saved. Use it for live shop data.
- **Stale-while-revalidate:** show the saved copy now and fetch a fresh one for next time.

### Service worker lifecycle

1. **Register:** the page asks the browser to install `/sw.js`.
2. **Install:** the service worker downloads and caches the app files.
3. **Activate:** it takes control and cleans up old caches.
4. **Update:** a changed `sw.js` installs in the background but **waits** until every tab of
   the app is closed, unless we tell it to skip waiting. That's why we need an "Update available" prompt.

### The golden rule for this project

> Stock, sales and payments are **never** served from cache. They must hit the server,
> or the shop could sell the same roll twice (see `04-SCREENS.md`). The PWA makes the
> **app screens** load offline; it does not make **posting** work offline.

---

## Part B — The phases

### Phase 0 — Manifest polish
The manifest and icons already exist. A few improvements remain.

- [x] Create `frontend/public/icon-maskable-512.png`: the logo inside the central ~80% "safe zone"
      with solid background colour all the way to the edges. Android crops maskable icons to circles
      or squircles, and the current one reuses `icon-512.png`, so its edges will be cut off.
      Check it at https://maskable.app.
- [x] Point the `"purpose": "maskable"` entry in the manifest at the new file.
- [x] Add `"id": "/"` to the manifest, which gives the app a stable identity.
- [ ] *(Optional)* Add `"shortcuts"` (long-press the icon to jump to Sell / Stock).

**Check it:** run `npm run build && npm run preview` in Chrome, then DevTools → **Application → Manifest**.
There should be no warnings, and the icons should preview correctly.

---

### Phase 1 — Hello, service worker
Goal: see a service worker come alive, with no caching yet.

- [ ] Create `frontend/public/sw.js` with three listeners that only `console.log`:
      `install`, `activate`, `fetch`.
- [ ] Register it in `frontend/src/main.tsx`, **only in production builds**:
      ```ts
      if ('serviceWorker' in navigator && import.meta.env.PROD) {
        window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js'))
      }
      ```
      *Why production only?* In `npm run dev`, a service worker would intercept Vite's hot reload
      and serve you stale code. That's very confusing.

**Check it:** run `npm run build && npm run preview`, then DevTools → **Application → Service Workers**.
You should see `sw.js` "activated and is running", and the console logs from each event.

**Learn by poking:** edit `sw.js`, rebuild, reload. Notice the new version sits in "waiting".
Click *skipWaiting* in DevTools and watch it take over. That's the lifecycle from Part A.

---

### Phase 2 — Precache the app shell (the tricky part)
Goal: the app's HTML/JS/CSS/icons are saved on the phone so the app opens with no signal.

**The problem:** Vite names build files with content hashes (`assets/index-a8f3c1.js`), and the
names change every build. A hand-written `sw.js` can't know them.

**The solution:** a small Vite plugin of about 25 lines, defined in `frontend/vite.config.ts`, that runs at the end of the build:

- [ ] Move the worker out of `public/` to `frontend/sw/sw.js`. It's now a **template** with two
      placeholders, `__VERSION__` and `__PRECACHE__`. (If it stayed in `public/`, Vite would also
      copy the raw template and the two `sw.js` files would collide.)
- [ ] In the plugin's `generateBundle(options, bundle)` hook (with `enforce: 'post'` and `apply: 'build'`):
      `Object.keys(bundle)` gives the hashed JS/CSS **and** `index.html`; `readdirSync('public')` gives
      the icons and manifest.
- [ ] Compute a **version**: a short sha256 of the sorted file list. Same files give the same version, and any change gives a new one.
- [ ] Fill in the placeholders and output the result with `this.emitFile({ type: 'asset', fileName: 'sw.js', source })`.
- [ ] In `sw.js` `install`: `event.waitUntil(...)` opens the cache `trendy-shell-<version>` and runs `cache.addAll(...)`,
      using `{ cache: 'reload' }` so it bypasses the browser's normal HTTP cache.

**Check it:** `dist/sw.js` contains a real version and file list. In DevTools → **Application → Cache Storage**
you see `trendy-shell-<version>` holding every file. (The app does **not** work offline yet: nothing
*reads* from the cache until Phase 3.)

---

### Phase 3 — Routing rules (the `fetch` handler)
Goal: each request gets the right strategy.

Rule of thumb: **only handle what you know; let everything else pass.** A `return` without
`event.respondWith()` means "browser, do what you'd normally do", which is the network.

| Request (checked in this order) | Rule | Why |
|---|---|---|
| Not `GET` (POST/PUT/PATCH/DELETE) | Pass through | Never cache a sale being posted |
| Other origins | Pass through | Not ours |
| `/api/*`, `/sanctum/*`, `/up`, `/storage/*` | Pass through (= network only) | Live data. On a shared shop phone, saved logged-in responses would be a privacy leak. `/storage` holds uploaded photos served by Laravel |
| Page navigations (`request.mode === 'navigate'`) | **Cached `/index.html`** (app-shell, cache first) | Single-page app: every URL boots the same HTML and React Router takes over. Cache-first opens instantly even on weak signal; new versions arrive via the update flow in Phase 4 |
| Anything in `PRECACHE` | Cache first, network fallback | Hashed files never change |
| Anything else | Pass through | Unknown, so don't touch it |

- [ ] Implement the handler above.

> Why not network-first for pages? On a weak signal, network-first waits for the request to time out
> before falling back, which can mean 10+ seconds of white screen. Cache-first is instant, and it also
> guarantees `index.html` and the JS/CSS it references come from the **same** version.

**Check it:** with DevTools offline, reload `/`, `/sell` and `/rolls/1`. The app shell loads (data
can't, which is Phase 5's job). Online, the **Network** tab shows JS/CSS "(ServiceWorker)", while
`/api/...` requests go to the network.

---

### Phase 4 — Updates and cleaning up
Goal: new deployments reach the phone safely.

- [ ] In `activate`: delete every cache whose name starts with `trendy-` but isn't the current version.
- [ ] In `activate`: call `self.clients.claim()` so the first install controls the page immediately.
- [ ] In `sw.js`: listen for a `message` of `'SKIP_WAITING'` and call `self.skipWaiting()`.
- [ ] Move registration out of `main.tsx` into `src/pwa/registerSW.ts`. It watches for a
      waiting worker (`registration.waiting`, `updatefound` → `statechange` → `'installed'`) **only
      when a controller already exists**, which means it's an update, not the first install.
- [ ] `src/pwa/UpdatePrompt.tsx`: a banner that **stays** until tapped, saying **"A new version of Trendy is ready"**
      with a **Refresh** button. (Not the toast system: toasts disappear after 5 seconds.)
- [ ] On tap: post `'SKIP_WAITING'` to the waiting worker. On `controllerchange`, reload, but **only
      if this tab asked for it**. Other open tabs show the banner instead.
- [ ] Check for updates when the app comes back to the foreground (`registration.update()` on
      `visibilitychange`). A shop phone may leave the app open for days.

> Never auto-reload. A reload in the middle of a sale would wipe the half-filled form.

**Check it:** build, open the app, change some visible text, build again, refocus the tab.
The toast appears, tapping it shows the new text, and only one `trendy-shell-*` cache remains.

---

### Phase 5 — Behaving well offline
Goal: offline is obvious and safe, not confusing.

- [ ] `src/pwa/useOnline.ts`: `navigator.onLine` + `online`/`offline` events through `useSyncExternalStore`.
- [ ] **Offline launch:** React Query *pauses* `/api/me` offline (`fetchStatus: 'paused'`), and a paused
      query isn't "loading", so `RequireAuth` in `App.tsx` redirected to `/login`. Show a
      "You're offline" screen instead; the paused query resumes by itself when the signal returns.
- [ ] **Mutations:** set `mutations: { networkMode: 'always' }` in `main.tsx`. The default *pauses* an
      offline mutation and **sends it automatically later**, which is dangerous for stock and sales.
- [ ] `src/pwa/OfflineBanner.tsx` inside the `AppShell` header: **"You're offline. Nothing can be saved until the connection is back."**
- [ ] `Button` in `components/ui.tsx`: buttons with `type="submit"` (all 32 forms) are disabled while offline.
- [ ] `toProblem` in `api/client.ts`: when offline, say **"Nothing was saved"** clearly.

> `navigator.onLine` only knows about *definitely* offline (no Wi-Fi or data at all). Connected to Wi-Fi with
> no internet still counts as "online", so the existing network-error message still matters.

**Check it:** go offline in DevTools while on the Sell page. The banner shows and submit buttons disable.
Reload while offline and you get the offline screen, not the login page. Go back online and it continues by itself.

---

### Phase 6 — Server and hosting
Goal: production serves the PWA files correctly over HTTPS.

- [ ] `docker/nginx.conf`: serve `/sw.js`, `/index.html` and `/manifest.webmanifest` with
      `Cache-Control: no-cache`. Otherwise browsers may hold an old worker and updates never arrive.
      (`/assets/` keeps its `immutable` 1-year rule, which is correct.)
- [ ] `docker/nginx.conf`: make sure the manifest is sent as `application/manifest+json`.
- [ ] Optionally add the `Service-Worker-Allowed` header. It's not needed while `sw.js` sits at the root.
- [x] Hosting with **HTTPS**: already in place on the deployed server.
- [ ] Verify the production env matches HTTPS: `SESSION_SECURE_COOKIE=true`, `APP_URL=https://<host>`,
      and `SANCTUM_STATEFUL_DOMAINS=<host>` (in `docker-compose.yml` / the server's `.env`).
- [ ] Real-phone testing: use the deployed HTTPS site. `http://<laptop-ip>:5180` still
      won't allow a service worker, so local phone testing isn't possible without a tunnel.

**Check it:** `curl -I https://<host>/sw.js` shows `Cache-Control: no-cache`.

---

### Phase 7 — Testing checklist
- [ ] DevTools → Application: manifest has no warnings, and the service worker is activated.
- [ ] Offline reload works on `/`, `/sell` and a deep link like `/stock/rolls/1`.
- [ ] `/api` is never served from the service worker cache.
- [ ] The update flow works and old caches are deleted.
- [ ] Logging out and logging in as another user shows no previous user's data.
- [ ] Lighthouse (DevTools → Lighthouse) passes the installability checks.
- [ ] **Android Chrome:** install it, launch it from the icon, and check it opens full-screen with the right colours.
- [ ] **iPhone Safari:** Share → Add to Home Screen, launch it, and check the same things.
- [ ] Camera capture (`components/CameraCapture.tsx`) still works in installed/standalone mode.

---

### Phase 8 — Install experience *(optional)*
- [ ] Catch `beforeinstallprompt` (Android/desktop), save the event, and show your own
      **"Install app"** button (for example in `UserMenuDialog`). Call `event.prompt()` on tap.
- [ ] Hide the button when already installed (`matchMedia('(display-mode: standalone)')`).
- [ ] On iPhone (no prompt exists), show a one-time hint: *Share → Add to Home Screen*.

---

### Later — separate features, not part of this migration
- **Push notifications** (for example "M-Pesa payment received"): needs VAPID keys, a Laravel
  push package and user permission. On iOS it only works once the app is installed.
- **Offline draft notes queue** (IndexedDB plus Background Sync). `04-SCREENS.md` allows
  drafts only. Posting stock or payments offline needs its own design.

---

## Files this work will touch

| File | Phase |
|---|---|
| `frontend/public/manifest.webmanifest`, new maskable icon | 0 |
| `frontend/public/sw.js` (Phase 1), moved to `frontend/sw/sw.js` (Phase 2+) | 1–4 |
| `frontend/src/main.tsx` (Phase 1), then `src/pwa/registerSW.ts` | 1, 4 |
| `frontend/vite.config.ts` (precache plugin) | 2 |
| `frontend/src/pwa/UpdatePrompt.tsx` (update banner) | 4 |
| `frontend/src/components/AppShell.tsx`, new `useOnline` hook | 5 |
| `docker/nginx.conf`, `docker-compose.yml` | 6 |

## Useful references
- MDN, Service Worker API: https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API
- web.dev, Learn PWA course: https://web.dev/learn/pwa
- Maskable icon editor: https://maskable.app

---

## Progress log

| Date | Phase | Notes |
|---|---|---|
| 2026-11-30 | — | Guide written. Manifest, icons and meta tags already in place. |
| 2026-11-30 | 6 | HTTPS already in place on the deployed server; only the env check and nginx headers remain. |
| 2026-11-30 | 0 | New "Draped T" icon (curtain rod = T crossbar, plum→rose gradient). icon.svg, 192/512 PNGs, maskable 512 (drawing scaled to fit the safe zone), 180px apple-touch-icon; manifest gets `id` and the maskable entry. |
