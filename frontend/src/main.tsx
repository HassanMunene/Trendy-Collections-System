import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { ToastProvider } from './components/Toast'
import { registerServiceWorker } from './pwa/registerSW'
import { UpdatePrompt } from './pwa/UpdatePrompt'
import './index.css'

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            // Shop Wi-Fi and mobile data can be patchy: retry briefly, refresh when the app is reopened.
            retry: (count, error: any) => count < 2 && !(error?.response?.status >= 400 && error?.response?.status < 500),
            refetchOnWindowFocus: true,
            staleTime: 30_000,
        },
        // Offline, React Query would PAUSE a mutation and send it automatically when the signal returns,
        // possibly minutes later and unnoticed. For stock and sales, fail now and let the person decide.
        mutations: { networkMode: 'always' },
    },
})

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <QueryClientProvider client={queryClient}>
            <ToastProvider>
                <App />
                <UpdatePrompt />
            </ToastProvider>
        </QueryClientProvider>
    </StrictMode>,
)

registerServiceWorker()
