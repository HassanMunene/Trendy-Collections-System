import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, Link, Outlet } from '@tanstack/react-router'
import axios from 'axios'
import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { http } from '../api/client'
import { ME_KEY } from '../auth/useMe'
import { EmptyState } from '../components/ui'

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: Root,
  notFoundComponent: () => (
    <EmptyState title="Page not found" action={<Link to="/" className="font-semibold text-rose-dark underline">Go home</Link>}>
      This link doesn't go anywhere in Trendy.
    </EmptyState>
  ),
})

function Root() {
  const qc = useQueryClient()
  // If the session expires (401) or a new PIN is demanded, refresh who we are.
  useEffect(() => {
    const id = http.interceptors.response.use(undefined, (error) => {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status
        const code = (error.response?.data as { code?: string } | undefined)?.code
        const isAuthCall = /\/(login|me)$/.test(error.config?.url ?? '')
        if (status === 401 && !isAuthCall) qc.setQueryData(ME_KEY, null)
        if (code === 'pin_change_required') qc.invalidateQueries({ queryKey: ME_KEY })
      }
      throw error
    })
    return () => http.interceptors.response.eject(id)
  }, [qc])
  return <Outlet />
}
