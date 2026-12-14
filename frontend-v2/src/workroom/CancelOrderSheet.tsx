import { useState, type FormEvent } from 'react'
import { toProblem, type ApiProblem } from '../api/client'
import { api } from '../api/endpoints'
import type { MoneyMethod, Order } from '../api/types'
import { MethodPicker } from '../components/MethodPicker'
import { Button, ErrorNotice, Field, Input, Notice, UnitInput } from '../components/ui'
import { Sheet } from '../layout/Sheet'
import { formatDate, formatKes, shillingsToCents } from '../lib/units'

/** Cancel an order with a reason, giving back some or all of the deposit if agreed. */
export function CancelOrderSheet({ order, onClose, onDone }: { order: Order; onClose: () => void; onDone: (o: Order) => void }) {
  const [reason, setReason] = useState('')
  const [refund, setRefund] = useState('')
  const [method, setMethod] = useState<MoneyMethod>('cash')
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const [busy, setBusy] = useState(false)
  const f = problem?.fields ?? {}

  async function submit(e: FormEvent) {
    e.preventDefault()
    const cents = refund.trim() ? shillingsToCents(refund) : 0
    const errors: Record<string, string> = {}
    if (!reason.trim()) errors.reason = 'Say why the order is cancelled.'
    if (cents === null) errors.refund_cents = 'Enter shillings, or leave empty.'
    if (Object.keys(errors).length || cents === null) {
      setProblem({ status: 422, message: 'Please fix the highlighted fields.', fields: errors })
      return
    }
    setBusy(true)
    setProblem(null)
    try {
      onDone(await api.cancelOrder(order.id, { reason: reason.trim(), refund_cents: cents, refund_method: cents > 0 ? method : null }))
    } catch (err) {
      setProblem(toProblem(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      onClose={onClose}
      title={`Cancel ${order.number}?`}
      description={`${order.customer?.name} · paid ${formatKes(order.paid_cents)}`}
      footer={
        <Button type="submit" form="cancel-order-form" variant="danger" busy={busy} block>
          Cancel order
        </Button>
      }
    >
      <form id="cancel-order-form" onSubmit={submit} className="grid gap-4" noValidate>
        {order.started_at && <Notice tone="warn">The fabric was already cut on {formatDate(order.started_at)}; it stays off the roll.</Notice>}
        <Field label="Why?" error={f.reason}>
          {(a) => <Input {...a} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Customer changed their mind" />}
        </Field>
        {order.paid_cents > 0 && (
          <>
            <Field label="Money given back" error={f.refund_cents} hint={`Up to ${formatKes(order.paid_cents)}. Leave empty if the shop keeps the deposit.`}>
              {(a) => <UnitInput {...a} unit="KES" unitFirst value={refund} onChange={(e) => setRefund(e.target.value)} />}
            </Field>
            {refund.trim() && shillingsToCents(refund) ? <MethodPicker methods={['cash', 'send_money', 'paybill']} value={method} onChange={setMethod} /> : null}
          </>
        )}
        {problem && !f.reason && !f.refund_cents && <ErrorNotice problem={problem} />}
      </form>
    </Sheet>
  )
}
