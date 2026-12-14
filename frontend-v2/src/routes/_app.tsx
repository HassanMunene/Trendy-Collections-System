import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { WifiOff } from 'lucide-react'
import { useEffect } from 'react'
import { toProblem } from '../api/client'
import { meQuery, useMe } from '../auth/useMe'
import { EmptyState, ErrorNotice, Loading } from '../components/ui'
import { AppShell } from '../layout/AppShell'

/**
 * Everything behind sign-in. Guests go to /login; temporary PINs must be changed first.
 * The check runs before the screen draws (beforeLoad), never during rendering: redirecting
 * from render fires again on every re-render while the next screen loads, and freezes the app.
 */
export const Route = createFileRoute('/_app')({
  beforeLoad: async ({ context, location }) => {
    let me
    try {
      me = await context.queryClient.ensureQueryData(meQuery)
    } catch {
      return // Offline or server down: the screen below says so.
    }
    if (!me) throw redirect({ to: '/login', search: { redirect: location.href === '/' ? undefined : location.href } })
    if (me.must_change_pin) throw redirect({ to: '/set-pin' })
  },
  component: SignedIn,
})

function SignedIn() {
  const { data: me, isLoading, isPaused, error, refetch } = useMe()
  const navigate = useNavigate()

  // Signed out later (session expired, signed out in another tab): go to sign-in once.
  useEffect(() => {
    if (me === null) void navigate({ to: '/login', replace: true })
    else if (me?.must_change_pin) void navigate({ to: '/set-pin', replace: true })
  }, [me, navigate])

  if (isPaused && me === undefined) {
    return (
      <EmptyState icon={<WifiOff className="size-7" />} title="You're offline">
        Trendy needs the internet to open. It carries on by itself when the connection is back.
      </EmptyState>
    )
  }
  if (error && !me) {
    return (
      <div className="mx-auto max-w-md p-4">
        <ErrorNotice problem={toProblem(error)} onRetry={() => refetch()} />
      </div>
    )
  }
  if (isLoading || !me || me.must_change_pin) return <Loading label="Opening Trendy…" />
  return <AppShell />
}
