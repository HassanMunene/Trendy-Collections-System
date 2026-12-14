import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { Phone } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { toProblem } from '../api/client'
import { api } from '../api/endpoints'
import { PinPad } from '../auth/PinPad'
import { forgetRememberedUser, rememberedUser, rememberUser, type RememberedUser } from '../auth/remembered'
import { meQuery, useSetMe } from '../auth/useMe'
import { Avatar } from '../components/Avatar'
import { Button, Notice } from '../components/ui'
import { isKenyanMobile, normalizePhone } from '../lib/phone'
import { formatPhone } from '../lib/units'

interface LoginSearch {
  redirect?: string
  idle?: boolean
}

export const Route = createFileRoute('/login')({
  validateSearch: (search: Record<string, unknown>): LoginSearch => ({
    // Only paths inside the app, never another site.
    redirect: typeof search.redirect === 'string' && search.redirect.startsWith('/') && !search.redirect.startsWith('//') ? search.redirect : undefined,
    idle: search.idle === true || search.idle === 'true' ? true : undefined,
  }),
  // Already signed in: straight to the app.
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery).catch(() => null)
    if (me) throw redirect({ to: '/' })
  },
  component: Login,
})

/**
 * Sign in like M-Pesa: phone number, then a 4-digit PIN. The last person on this device is
 * remembered, so they go straight to the PIN; anyone else taps "Not you?".
 */
function Login() {
  const { redirect: back, idle } = Route.useSearch()
  const setMe = useSetMe()
  const navigate = useNavigate()
  const [known, setKnown] = useState<RememberedUser | null>(rememberedUser)
  const [phone, setPhone] = useState(known ? formatPhone(known.phone) : '')
  const [step, setStep] = useState<'phone' | 'pin'>(known ? 'pin' : 'phone')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function tryPin(pin: string) {
    setBusy(true)
    setError('')
    try {
      const me = await api.login(normalizePhone(phone) ?? phone, pin)
      rememberUser({ name: me.name, phone: me.phone })
      setMe(me)
      await (back ? navigate({ href: back, replace: true }) : navigate({ to: '/', replace: true }))
    } catch (err) {
      const problem = toProblem(err)
      // A switched-off account or a bad number is only discovered here; show it on the number step.
      if (problem.fields.phone && !problem.fields.pin) {
        setStep('phone')
        setError(problem.fields.phone)
      } else {
        setError(problem.fields.pin ?? problem.message)
      }
    } finally {
      setBusy(false)
    }
  }

  function notMe() {
    forgetRememberedUser()
    setKnown(null)
    setPhone('')
    setError('')
    setStep('phone')
  }

  if (step === 'phone') {
    return (
      <Frame>
        <form
          className="flex flex-1 flex-col"
          noValidate
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            if (!isKenyanMobile(phone)) {
              setError('Enter a Kenyan mobile number like 0712 345 678.')
              return
            }
            setError('')
            setStep('pin')
          }}
        >
          <img src="/icon.svg" alt="" className="size-16 rounded-2xl shadow-md" />
          <h1 className="mt-6 text-[26px] leading-tight font-bold text-plum">What's your phone number?</h1>
          <p className="mt-1 text-[15px] text-ink-muted">The number the owner registered for you.</p>

          {idle && (
            <Notice tone="warn" className="mt-5">
              You were signed out after a long time without activity. Sign in to carry on.
            </Notice>
          )}

          <label className="mt-7 flex min-h-14 items-center gap-3 rounded-2xl border border-line bg-white px-4 focus-within:border-rose">
            <Phone className="size-5 shrink-0 text-ink-muted" aria-hidden />
            <span className="sr-only">Phone number</span>
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              autoFocus
              placeholder="0712 345 678"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              aria-invalid={error ? true : undefined}
              className="tabular min-w-0 flex-1 bg-transparent text-[20px] font-semibold tracking-wide text-ink placeholder:font-normal placeholder:text-ink-faint focus:outline-none"
            />
          </label>
          {error && (
            <p role="alert" className="mt-2 text-[14px] font-semibold text-danger">
              {error}
            </p>
          )}

          <div className="mt-auto pt-8">
            <Button type="submit" block disabled={phone.replace(/\D/g, '').length < 9}>
              Continue
            </Button>
          </div>
        </form>
      </Frame>
    )
  }

  const firstName = known?.name.trim().split(/\s+/)[0]
  return (
    <Frame>
      <div className="flex flex-1 flex-col items-center text-center">
        {known ? (
          <>
            <Avatar name={known.name} size={80} className="ring-4 ring-rose-soft" />
            <h1 className="mt-4 text-[24px] font-bold text-plum">Welcome back, {firstName}</h1>
          </>
        ) : (
          <>
            <img src="/icon.svg" alt="" className="size-16 rounded-2xl shadow-md" />
            <h1 className="mt-4 text-[22px] font-bold text-plum">Trendy Collections</h1>
          </>
        )}
        <p className="tabular mt-1 text-[15px] text-ink-muted">{formatPhone(normalizePhone(phone) ?? phone)}</p>

        {idle && (
          <Notice tone="warn" className="mt-4 w-full text-left">
            You were signed out after a long time without activity.
          </Notice>
        )}

        <div className="mt-7 w-full">
          <PinPad label="Enter your PIN" onComplete={tryPin} error={error || undefined} busy={busy} />
        </div>

        <div className="mt-auto flex w-full items-center justify-between gap-4 pt-6 text-[14px] font-semibold">
          <span className="text-left text-ink-muted">Forgot your PIN? Ask the owner.</span>
          <button type="button" onClick={notMe} className="min-h-11 shrink-0 text-rose-dark">
            {known ? 'Not you?' : 'Change number'}
          </button>
        </div>
      </div>
    </Frame>
  )
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-blush-100 px-6 pt-[max(2.5rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col">{children}</div>
    </div>
  )
}
