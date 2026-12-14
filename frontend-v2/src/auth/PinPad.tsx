import { Delete } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { cx } from '../lib/cx'
import { PIN_LENGTH } from './pin'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const

/**
 * Four dots and a big keypad, like M-Pesa: thumbs, not a keyboard. A laptop keyboard's digits
 * work too. Used to sign in and to choose a PIN.
 */
export function PinPad({
  onComplete,
  error,
  busy = false,
  label,
}: {
  /** Called with the 4 digits. Return a promise to keep the pad locked until it settles. */
  onComplete: (pin: string) => void | Promise<unknown>
  /** Shown under the dots; the dots shake and clear when it changes. */
  error?: string
  busy?: boolean
  label: string
}) {
  const [pin, setPinState] = useState('')
  // Each new error shakes the dots once.
  const [shake, setShake] = useState({ error, key: error ? 1 : 0 })
  if (shake.error !== error) setShake({ error, key: error ? shake.key + 1 : shake.key })
  // The source of truth, so a fast double tap can never add a fifth digit or send the PIN twice.
  const pinRef = useRef('')
  const handingOver = useRef(false)

  const setPin = useCallback((next: string) => {
    pinRef.current = next
    setPinState(next)
  }, [])

  const press = useCallback(
    (digit: string) => {
      if (busy || handingOver.current || pinRef.current.length >= PIN_LENGTH) return
      const next = pinRef.current + digit
      setPin(next)
      if (next.length < PIN_LENGTH) return
      handingOver.current = true
      // Let the last dot fill before handing the PIN over.
      window.setTimeout(() => {
        void Promise.resolve(onComplete(next)).finally(() => {
          handingOver.current = false
          setPin('')
        })
      }, 120)
    },
    [busy, onComplete, setPin],
  )

  const erase = useCallback(() => {
    if (!busy && !handingOver.current) setPin(pinRef.current.slice(0, -1))
  }, [busy, setPin])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof HTMLInputElement) return
      if (/^\d$/.test(event.key)) press(event.key)
      else if (event.key === 'Backspace') erase()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [press, erase])

  return (
    <div className="flex flex-col items-center">
      <p className="text-center text-[18px] font-bold text-plum">{label}</p>
      <div key={shake.key} className={cx('mt-4 flex gap-6', shake.key > 0 && 'pin-shake')} role="status" aria-label={`${pin.length} of ${PIN_LENGTH} digits entered`}>
        {Array.from({ length: PIN_LENGTH }, (_, index) => (
          <span
            key={index}
            className={cx(
              'grid size-[18px] place-items-center rounded-full border-2 transition-colors',
              index < pin.length ? 'border-rose' : error ? 'border-danger/70' : 'border-plum/25',
            )}
          >
            {index < pin.length && <span className="dot-in size-full rounded-full bg-rose" />}
          </span>
        ))}
      </div>
      <p role="alert" className="mt-3 min-h-5 max-w-xs text-center text-[14px] font-semibold text-danger">
        {error}
      </p>

      <div className="mt-5 grid w-full max-w-[19rem] grid-cols-3 gap-x-4 gap-y-3" aria-busy={busy}>
        {KEYS.map((digit) => (
          <Key key={digit} onPress={() => press(digit)} disabled={busy}>
            {digit}
          </Key>
        ))}
        <span />
        <Key onPress={() => press('0')} disabled={busy}>
          0
        </Key>
        <Key onPress={erase} disabled={busy} label="Delete" subtle>
          <Delete className="size-6" aria-hidden />
        </Key>
      </div>
    </div>
  )
}

function Key({ children, onPress, disabled, label, subtle = false }: { children: ReactNode; onPress: () => void; disabled: boolean; label?: string; subtle?: boolean }) {
  return (
    <button
      type="button"
      onClick={onPress}
      disabled={disabled}
      aria-label={label}
      className={cx(
        'tabular flex h-[68px] items-center justify-center rounded-[22px] text-[28px] font-semibold transition duration-100 active:scale-95 disabled:opacity-50',
        subtle ? 'text-ink-muted active:bg-blush-200' : 'bg-white text-plum shadow-[0_1px_2px_rgb(67_37_58/0.08)] active:bg-rose-soft active:text-rose-dark',
      )}
    >
      {children}
    </button>
  )
}
