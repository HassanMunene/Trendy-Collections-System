import { useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toProblem, type ApiProblem } from '../api/client'
import { api } from '../api/endpoints'
import type { PaymentMethod, Sale, SaleBody } from '../api/types'
import { MethodPicker } from '../components/MethodPicker'
import { useToast } from '../components/toast-context'
import { Button, ErrorNotice, Field, Notice, UnitInput } from '../components/ui'
import { Sheet } from '../layout/Sheet'
import { cx } from '../lib/cx'
import { CUSTOMERS_KEY, PRODUCTS_KEY } from '../lib/useCatalogue'
import { formatKes, formatMetres, quantityLabel, shillingsToCents } from '../lib/units'
import { basketTotal, lineTitle, type Basket, type BasketLine } from './basket'

interface PaymentDraft {
  method: PaymentMethod
  amount: string
  code: string
}

const ALL_METHODS = ['cash', 'send_money', 'paybill', 'account'] as const

/** Check the basket, say how it was paid, record the sale. */
export function CheckoutSheet({
  sale,
  onEdit,
  onRemove,
  onPickCustomer,
  onClose,
  onRecorded,
}: {
  sale: Basket
  onEdit: (l: BasketLine) => void
  onRemove: (key: string) => void
  onPickCustomer: () => void
  onClose: () => void
  onRecorded: (sale: Sale) => void
}) {
  const qc = useQueryClient()
  const toast = useToast()
  const { lines, customer, walkInName } = sale
  const total = basketTotal(lines)
  const [payments, setPayments] = useState<PaymentDraft[]>([{ method: 'cash', amount: '', code: '' }])
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const [busy, setBusy] = useState(false)
  const f = problem?.fields ?? {}

  // One payment always covers the whole total; splitting makes each amount editable, and a
  // blank last amount takes whatever is still owed.
  const split = payments.length > 1
  const typed = payments.map((p) => (p.amount.trim() === '' ? null : shillingsToCents(p.amount)))
  const othersTotal = typed.slice(0, -1).reduce<number>((s, a) => s + (a ?? 0), 0)
  const lastBlank = payments[payments.length - 1]?.amount.trim() === ''
  const amounts = payments.map((_, i) => {
    if (!split) return i === 0 ? total : 0
    if (i === payments.length - 1 && lastBlank) return Math.max(0, total - othersTotal)
    return typed[i]
  })
  const remaining = total - amounts.reduce<number>((s, a) => s + (a ?? 0), 0)

  const update = (i: number, patch: Partial<PaymentDraft>) => setPayments((ps) => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setProblem(null)
    if (lines.length === 0) return
    if (split && remaining !== 0) {
      setProblem({ status: 422, message: remaining > 0 ? `${formatKes(remaining)} still to pay.` : `Payments are ${formatKes(-remaining)} more than the total.`, fields: {} })
      return
    }
    if (payments.some((p) => p.method === 'account') && !customer) {
      setProblem({ status: 422, message: 'Choose the customer before putting a sale on "to pay".', fields: {} })
      return
    }
    const body: SaleBody = {
      customer_id: customer?.id ?? null,
      customer_name: customer ? undefined : walkInName.trim(),
      lines: lines.map((l) =>
        l.kind === 'product' ? { stock_item_id: l.product.id, quantity: l.quantity, total_cents: l.amountCents } : { roll_id: l.roll.id, length_cm: l.lengthCm, total_cents: l.amountCents },
      ),
      payments:
        total === 0
          ? []
          : payments.map((p, i) => ({ method: p.method, amount_cents: amounts[i] ?? 0, mpesa_code: p.code.trim() || null })).filter((p) => p.amount_cents > 0),
    }
    setBusy(true)
    try {
      const recorded = await api.recordSale(body)
      for (const queryKey of [PRODUCTS_KEY, CUSTOMERS_KEY, ['day-book'], ['dashboard'], ['rolls']]) void qc.invalidateQueries({ queryKey })
      toast.success(`Sale ${recorded.number} recorded · ${formatKes(recorded.total_cents)}`)
      onRecorded(recorded)
    } catch (err) {
      setProblem(toProblem(err))
    } finally {
      setBusy(false)
    }
  }

  const who = customer ? `${customer.name}${customer.stall ? ` · ${customer.stall}` : ''}` : walkInName.trim() || 'Walk-in customer'

  return (
    <Sheet
      onClose={onClose}
      title="Take payment"
      description={who}
      footer={
        <Button type="submit" form="checkout-form" busy={busy} disabled={lines.length === 0} block>
          Record sale · {formatKes(total)}
        </Button>
      }
    >
      <form id="checkout-form" onSubmit={submit} className="grid gap-5" noValidate>
        <section className="overflow-hidden rounded-2xl bg-white">
          <ul className="divide-y divide-line-soft">
            {lines.map((l) => (
              <li key={l.key} className="flex items-center">
                <button type="button" onClick={() => onEdit(l)} className="flex min-h-15 min-w-0 flex-1 items-center gap-3 py-2.5 pl-4 text-left active:bg-blush-100">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-plum">{lineTitle(l)}</span>
                    <span className="block text-[13px] text-ink-muted">{l.kind === 'product' ? quantityLabel(l.quantity, l.product.unit) : `${formatMetres(l.lengthCm)} from roll ${l.roll.tag}`}</span>
                  </span>
                  <span className="tabular text-[15px] font-semibold">{formatKes(l.amountCents)}</span>
                </button>
                <button type="button" onClick={() => onRemove(l.key)} aria-label={`Remove ${lineTitle(l)}`} className="grid size-12 shrink-0 place-items-center text-ink-muted active:text-danger">
                  <Trash2 className="size-5" />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex items-baseline justify-between border-t border-line-soft px-4 py-3">
            <span className="font-semibold text-ink-muted">Total</span>
            <span className="tabular text-[26px] leading-tight font-bold text-plum">{formatKes(total)}</span>
          </div>
        </section>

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
                <Button variant="ghost" className="justify-self-start" onClick={() => setPayments((ps) => ps.filter((_, j) => j !== i))}>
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
          <Button
            variant="secondary"
            onClick={() =>
              setPayments((ps) => {
                // Freeze what the current last payment covers; the new one takes the rest.
                const fixed = ps.map((p, j) => (j === ps.length - 1 && p.amount.trim() === '' && split ? { ...p, amount: String((amounts[j] ?? 0) / 100) } : p))
                return [...fixed, { method: fixed[fixed.length - 1].method === 'cash' ? 'send_money' : 'cash', amount: '', code: '' }]
              })
            }
          >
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
    </Sheet>
  )
}
