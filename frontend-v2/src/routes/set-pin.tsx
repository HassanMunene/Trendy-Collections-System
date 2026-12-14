import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { ChangePinForm } from '../auth/ChangePinForm'
import { meQuery, useMe } from '../auth/useMe'
import { Loading } from '../components/ui'

/** The owner gave this person a temporary PIN; they choose their own before anything else. */
export const Route = createFileRoute('/set-pin')({
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery).catch(() => null)
    if (!me) throw redirect({ to: '/login' })
    if (!me.must_change_pin) throw redirect({ to: '/' })
  },
  component: SetPin,
})

function SetPin() {
  const { data: me } = useMe()
  const navigate = useNavigate()
  if (!me) return <Loading />

  return (
    <div className="flex min-h-dvh flex-col bg-blush-100 px-6 pt-[max(2.5rem,env(safe-area-inset-top))] pb-10">
      <div className="mx-auto w-full max-w-sm text-center">
        <h1 className="text-[24px] leading-tight font-bold text-plum">Welcome, {me.name.split(' ')[0]}</h1>
        <p className="mt-1 mb-6 text-[15px] text-ink-muted">Choose your own PIN. You'll use it every time you sign in.</p>
        <ChangePinForm temporary onDone={() => navigate({ to: '/', replace: true })} />
      </div>
    </div>
  )
}
