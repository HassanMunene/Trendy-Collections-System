/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'

// Builds dist/sw.js from sw/sw.js, filling in the list of files to precache and a version.
function serviceWorker(): Plugin {
  return {
    name: 'trendy-service-worker',
    apply: 'build', // only for `npm run build`, never in dev
    enforce: 'post', // run after Vite's own plugins, so index.html is already in the bundle

    generateBundle(_options, bundle) {
      // 1. Every file this build produces: hashed JS/CSS + index.html
      const built = Object.keys(bundle)
      // 2. Files copied from public/: icons, manifest
      const publicFiles = readdirSync(new URL('./public', import.meta.url))

      const precache = [...built, ...publicFiles]
        .filter((file) => !file.endsWith('.map')) // source maps aren't needed on the phone
        .map((file) => '/' + file) // URLs, not file names
        .sort()

      // Same files → same hash; any change → new version → phones update.
      const version = createHash('sha256').update(precache.join('\n')).digest('hex').slice(0, 8)

      const template = readFileSync(new URL('./sw/sw.js', import.meta.url), 'utf8')
      // Fail the build rather than ship a worker that crashes on an undefined placeholder.
      for (const placeholder of ['__VERSION__', '__PRECACHE__']) {
        if (!template.includes(placeholder)) this.error(`sw/sw.js is missing the ${placeholder} placeholder`)
      }
      // replaceAll, not replace: replace() only swaps the FIRST match, which may be in a comment.
      const source = template
        .replaceAll('__VERSION__', JSON.stringify(version))
        .replaceAll('__PRECACHE__', JSON.stringify(precache))

      // Add sw.js to the build output, at the root of dist/
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

// In development the new app runs on :5181 (the old one keeps :5180) and forwards API calls to Laravel on :8010
// (fixed ports chosen so they don't clash with other local projects on 8000/5173),
// so the browser sees one site and Sanctum's session cookies just work.
const backend = process.env.BACKEND_URL ?? 'http://127.0.0.1:8010'

export default defineConfig({
  plugins: [
    // Generates src/routeTree.gen.ts from src/routes. Must come before react().
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    serviceWorker(),
  ],
  server: {
    host: true, // reachable from a phone on the same Wi-Fi: http://<laptop-ip>:5181
    port: 5181,
    strictPort: true,
    proxy: {
      '/api': { target: backend, changeOrigin: false },
      '/sanctum': { target: backend, changeOrigin: false },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
