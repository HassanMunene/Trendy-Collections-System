import { Field, Input } from '../components/ui'
import { PIN_LENGTH } from '../auth/pin'

/** A 4-digit PIN typed by the owner for someone else: shown as digits so it can be read out. */
export function PinField({ label, value, onChange, error, hint }: { label: string; value: string; onChange: (pin: string) => void; error?: string; hint?: string }) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(a) => (
        <Input
          {...a}
          inputMode="numeric"
          autoComplete="off"
          maxLength={PIN_LENGTH}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, PIN_LENGTH))}
          className="tabular text-[22px] tracking-[0.5em]"
          placeholder="••••"
        />
      )}
    </Field>
  )
}
