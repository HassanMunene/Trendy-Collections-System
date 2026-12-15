import { MethodPicker } from '../components/MethodPicker'
import { Button, ErrorNotice, Field, Notice, UnitInput } from '../components/ui'
import { cx } from '../lib/cx'
import { formatKes } from '../lib/units'
import type { Basket } from './basket'
import { ALL_METHODS, type PaymentState } from './usePayment'

/** How the sale was paid: method buttons, M-Pesa code, split payments, and any problem. */
export function PaymentFields({
  payment,
  sale,
  formId,
  onPickCustomer,
}: {
  payment: PaymentState
  sale: Basket
  formId: string
  onPickCustomer: () => void
}) {
  const { payments, problem, split, amounts, othersTotal, remaining, update, removePayment, addPayment, submit, total } = payment
  const f = problem?.fields ?? {}
  const { customer } = sale

  return (
    <form id={formId} onSubmit={submit} className="grid gap-5" noValidate>
      {total > 0 &&
        payments.map((p, i) => (
          <fieldset key={i} className="grid gap-3">
            <legend className="mb-2 text-[13px] font-bold tracking-wide text-ink-muted uppercase">{split ? `Payment ${i + 1}` : 'Paid by'}</legend>
            <MethodPicker
              methods={ALL_METHODS}
              value={p.method}
              onChange={(m) => {
                update(i, { method: m })
                if (m === 'account' && !customer) onPickCustomer()
              }}
              code={p.code}
              onCode={(code) => update(i, { code })}
              codeError={f[`payments.${i}.mpesa_code`]}
            />
            {split && (
              <Field label="Amount" error={f[`payments.${i}.amount_cents`]}>
                {(a) => (
                  <UnitInput
                    {...a}
                    unit="KES"
                    unitFirst
                    value={p.amount}
                    onChange={(e) => update(i, { amount: e.target.value })}
                    placeholder={i === payments.length - 1 ? `${(Math.max(0, total - othersTotal) / 100).toLocaleString('en-KE')} (the rest)` : 'e.g. 2,000'}
                  />
                )}
              </Field>
            )}
            {p.method === 'account' && customer && <Notice tone="warn">{customer.name} will owe {formatKes(split ? (amounts[i] ?? 0) : total)}.</Notice>}
            {p.method === 'account' && !customer && (
              <Button variant="secondary" onClick={onPickCustomer}>
                Choose who owes it
              </Button>
            )}
            {split && (
              <Button variant="ghost" className="justify-self-start" onClick={() => removePayment(i)}>
                Remove this payment
              </Button>
            )}
          </fieldset>
        ))}

      {total > 0 && split && (
        <p className={cx('text-[14px] font-semibold', remaining === 0 ? 'text-success' : 'text-warn')}>
          {remaining === 0 ? 'Payments match the total.' : remaining > 0 ? `${formatKes(remaining)} still to pay.` : `${formatKes(-remaining)} too much.`}
        </p>
      )}
      {total > 0 && payments.length < 4 && (
        <Button variant="secondary" onClick={addPayment}>
          {split ? 'Add another payment' : 'Paid two ways? Split it'}
        </Button>
      )}

      {problem && <ErrorNotice problem={problem.fields.payments ? { ...problem, message: problem.fields.payments } : problem} />}
      {Object.entries(f)
        .filter(([k]) => k.startsWith('lines.'))
        .map(([k, v]) => (
          <Notice key={k} tone="warn">
            {v}
          </Notice>
        ))}
    </form>
  )
}

/** The big submit button for a payment form. Lives in the form's footer. */
export function RecordButton({ payment, formId }: { payment: PaymentState; formId: string }) {
  return (
    <Button type="submit" form={formId} busy={payment.busy} disabled={!payment.canRecord} block>
      Record sale · {formatKes(payment.total)}
    </Button>
  )
}
