import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createRouter, RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ToastProvider } from './components/Toast'
import { registerServiceWorker } from './pwa/registerSW'
import { UpdatePrompt } from './pwa/UpdatePrompt'
import { routeTree } from './routeTree.gen'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Shop Wi-Fi and mobile data can be patchy: retry briefly, refresh when the app is reopened.
      retry: (count, error: unknown) => {
        const status = (error as { response?: { status?: number } })?.response?.status
        return count < 2 && !(status !== undefined && status >= 400 && status < 500)
      },
      refetchOnWindowFocus: true,
      staleTime: 30_000,
    },
    // Never queue a sale or stock change to send later: fail now and let the person decide.
    mutations: { networkMode: 'always' },
  },
})

const router = createRouter({
  routeTree,
  context: { queryClient },
  scrollRestoration: true,
  defaultPreloadStaleTime: 0,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <RouterProvider router={router} />
        <UpdatePrompt />
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>,
)

registerServiceWorker()
