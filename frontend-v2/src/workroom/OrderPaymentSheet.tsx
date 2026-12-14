import { useState, type FormEvent } from 'react'
import { toProblem, type ApiProblem } from '../api/client'
import { api } from '../api/endpoints'
import type { MoneyMethod, Order, PaymentMethod } from '../api/types'
import { MethodPicker } from '../components/MethodPicker'
import { Button, ErrorNotice, Field, Notice, UnitInput } from '../components/ui'
import { Sheet } from '../layout/Sheet'
import { formatKes, shillingsToCents } from '../lib/units'

/** Money towards an order, or the customer collecting it (the balance is paid or goes on "to pay"). */
export function OrderPaymentSheet({ order, collect, onClose, onDone }: { order: Order; collect: boolean; onClose: () => void; onDone: (o: Order) => void }) {
  const [amount, setAmount] = useState(String(order.balance_cents / 100))
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [code, setCode] = useState('')
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const [busy, setBusy] = useState(false)
  const f = problem?.fields ?? {}

  async function submit(e: FormEvent) {
    e.preventDefault()
    const cents = collect ? order.balance_cents : shillingsToCents(amount)
    if (cents === null || (!collect && cents <= 0)) {
      setProblem({ status: 422, message: 'Please fix the highlighted fields.', fields: { amount_cents: 'Enter the amount paid.' } })
      return
    }
    setBusy(true)
    setProblem(null)
    try {
      const o = collect
        ? await api.collectOrder(order.id, cents > 0 ? [{ method, amount_cents: cents, mpesa_code: code.trim() || null }] : [])
        : await api.payOrder(order.id, { method: method as MoneyMethod, amount_cents: cents, mpesa_code: code.trim() || null })
      onDone(o)
    } catch (err) {
      setProblem(toProblem(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      onClose={onClose}
      title={collect ? 'Customer is collecting' : 'Take a payment'}
      description={`${order.customer?.name} · ${order.number} · balance ${formatKes(order.balance_cents)}`}
      footer={
        <Button type="submit" form="order-payment-form" busy={busy} block>
          {collect ? (order.balance_cents > 0 ? `Collected · ${formatKes(order.balance_cents)} paid` : 'Collected') : 'Save payment'}
        </Button>
      }
    >
      <form id="order-payment-form" onSubmit={submit} className="grid gap-4" noValidate>
        {collect ? (
          <Notice>{order.balance_cents > 0 ? `They pay the balance of ${formatKes(order.balance_cents)} now, or it goes on their "to pay".` : 'Fully paid. Any products on the order come off the shelf now.'}</Notice>
        ) : (
          <Field label="Amount" error={f.amount_cents} hint="Part payments are fine.">
            {(a) => <UnitInput {...a} unit="KES" unitFirst value={amount} onChange={(e) => setAmount(e.target.value)} onFocus={(e) => e.target.select()} />}
          </Field>
        )}
        {(!collect || order.balance_cents > 0) && (
          <MethodPicker
            methods={collect ? ['cash', 'send_money', 'paybill', 'account'] : ['cash', 'send_money', 'paybill']}
            value={method}
            onChange={setMethod}
            code={code}
            onCode={setCode}
            codeError={f.mpesa_code ?? f['payments.0.mpesa_code']}
          />
        )}
        {problem && !f.amount_cents && !f.mpesa_code && !f['payments.0.mpesa_code'] && <ErrorNotice problem={problem.fields.payments ? { ...problem, message: problem.fields.payments } : problem} />}
      </form>
    </Sheet>
  )
}
