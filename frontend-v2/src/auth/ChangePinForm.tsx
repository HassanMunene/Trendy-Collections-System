import { useState } from 'react'
import { toProblem } from '../api/client'
import { api } from '../api/endpoints'
import { isEasyPin } from './pin'
import { PinPad } from './PinPad'
import { useSetMe } from './useMe'

type Step = 'current' | 'new' | 'confirm'

/**
 * Choose a new PIN on the keypad: the current one, the new one, then the new one again.
 * Used after the owner gives a temporary PIN, and from My account.
 */
export function ChangePinForm({ temporary = false, onDone }: { temporary?: boolean; onDone: () => void }) {
  const setMe = useSetMe()
  const [step, setStep] = useState<Step>('current')
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const labels: Record<Step, string> = {
    current: temporary ? 'Enter the PIN the owner gave you' : 'Enter your current PIN',
    new: 'Choose your new PIN',
    confirm: 'Enter the new PIN again',
  }

  async function complete(pin: string) {
    if (step === 'current') {
      setCurrent(pin)
      setError('')
      setStep('new')
      return
    }
    if (step === 'new') {
      if (isEasyPin(pin)) {
        setError('That PIN is too easy to guess. Choose another.')
        return
      }
      if (pin === current) {
        setError('Choose a PIN different from the current one.')
        return
      }
      setNext(pin)
      setError('')
      setStep('confirm')
      return
    }
    if (pin !== next) {
      setError("The two PINs didn't match. Choose your new PIN again.")
      setStep('new')
      return
    }
    setBusy(true)
    try {
      setMe(await api.changePin({ current_pin: current, pin: next, pin_confirmation: pin }))
      onDone()
    } catch (err) {
      const problem = toProblem(err)
      if (problem.fields.current_pin) {
        setError(problem.fields.current_pin)
        setStep('current')
      } else {
        setError(problem.fields.pin ?? problem.message)
        setStep('new')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <ol className="mb-6 flex justify-center gap-2" aria-label="Steps">
        {(['current', 'new', 'confirm'] as const).map((s, i) => (
          <li
            key={s}
            aria-current={s === step ? 'step' : undefined}
            className={`h-1.5 w-10 rounded-full ${i <= ['current', 'new', 'confirm'].indexOf(step) ? 'bg-rose' : 'bg-blush-300'}`}
          />
        ))}
      </ol>
      {/* A fresh pad per step, so the dots start empty. */}
      <PinPad key={step} label={labels[step]} onComplete={complete} error={error || undefined} busy={busy} />
      {step === 'new' && !error && <p className="mt-3 text-center text-[13px] text-ink-muted">Four digits only you know. Not 1234 or your birth year.</p>}
    </div>
  )
}
