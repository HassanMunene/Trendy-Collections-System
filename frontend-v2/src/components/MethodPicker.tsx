import type { PaymentMethod } from '../api/types'
import { PAYMENT_METHODS } from '../lib/payments'
import { ChoiceGrid } from './Choice'
import { Field, Input } from './ui'

/** How money moved, plus the M-Pesa code when it went through M-Pesa. */
export function MethodPicker<M extends PaymentMethod>({
  methods,
  value,
  onChange,
  code,
  onCode,
  codeError,
  labels = {},
}: {
  methods: readonly M[]
  value: M
  onChange: (m: M) => void
  code?: string
  onCode?: (code: string) => void
  codeError?: string
  labels?: Partial<Record<PaymentMethod, string>>
}) {
  const options = PAYMENT_METHODS.filter((m) => (methods as readonly PaymentMethod[]).includes(m.key))
  const isMpesa = options.find((m) => m.key === value)?.mpesa ?? false
  return (
    <div className="grid gap-3">
      <ChoiceGrid
        label="Paid with"
        columns={options.length === 3 ? 3 : 2}
        options={options.map((m) => ({ key: m.key as M, label: labels[m.key] ?? m.label, hint: m.hint }))}
        value={value}
        onChange={onChange}
      />
      {isMpesa && onCode && <MpesaCodeField value={code ?? ''} onChange={onCode} error={codeError} />}
    </div>
  )
}

export function MpesaCodeField({ value, onChange, error }: { value: string; onChange: (code: string) => void; error?: string }) {
  return (
    <Field label="M-Pesa code" error={error} hint="From the M-Pesa message, e.g. TKL3X9ABCD. Optional, but it lets us match the statement.">
      {(a) => (
        <Input
          {...a}
          value={value}
          onChange={(e) => onChange(e.target.value.toUpperCase().replace(/\s/g, ''))}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          className="tabular tracking-wider uppercase"
          maxLength={12}
        />
      )}
    </Field>
  )
}
