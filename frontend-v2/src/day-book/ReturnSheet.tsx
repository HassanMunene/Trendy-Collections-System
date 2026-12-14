import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { toProblem, type ApiProblem } from '../api/client'
import { api } from '../api/endpoints'
import type { RefundMethod, Sale } from '../api/types'
import { ChoiceGrid, Stepper } from '../components/Choice'
import { useToast } from '../components/toast-context'
import { Button, ErrorNotice, Field, Input, Notice, UnitInput } from '../components/ui'
import { Sheet } from '../layout/Sheet'
import { CUSTOMERS_KEY, PRODUCTS_KEY } from '../lib/useCatalogue'
import { formatKes, quantityLabel, shillingsToCents } from '../lib/units'

const REFUNDS: { key: RefundMethod; label: string; hint: string }[] = [
  { key: 'cash', label: 'Cash back', hint: 'From the drawer' },
  { key: 'send_money', label: 'M-Pesa back', hint: 'Sent from 0712 403 671' },
  { key: 'account', label: 'Off their debt', hint: 'Credit to account' },
  { key: 'none', label: 'Exchange', hint: 'No money back' },
]

/** Goods brought back from a sale: back on the shelf, and the customer paid back. */
export function ReturnSheet({ sale, onClose, onReturned }: { sale: Sale; onClose: () => void; onReturned: (s: Sale) => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const returnable = (sale.lines ?? []).filter((l) => l.kind === 'product' && (l.quantity ?? 0) - l.returned_quantity > 0)
  const [qty, setQty] = useState<Record<number, number>>({})
  const [method, setMethod] = useState<RefundMethod>('cash')
  const [refund, setRefund] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const [busy, setBusy] = useState(false)
  const f = problem?.fields ?? {}

  // What the customer actually paid for the pieces coming back: the most that can be refunded.
  const max = returnable.reduce((sum, l) => sum + Math.floor((l.total_cents * (qty[l.id] ?? 0)) / (l.quantity ?? 1)), 0)
  const refundCents = method === 'none' ? 0 : refund === null ? max : shillingsToCents(refund)
  const chosen = returnable.filter((l) => (qty[l.id] ?? 0) > 0)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (chosen.length === 0) {
      setProblem({ status: 422, message: 'Choose what came back.', fields: {} })
      return
    }
    if (!reason.trim()) {
      setProblem({ status: 422, message: 'Please fix the highlighted fields.', fields: { reason: 'Say why the goods came back.' } })
      return
    }
    if (refundCents === null) {
      setProblem({ status: 422, message: 'Please fix the highlighted fields.', fields: { refund_cents: 'Enter the refund in shillings.' } })
      return
    }
    setBusy(true)
    setProblem(null)
    try {
      const updated = await api.returnItems(sale.id, {
        lines: chosen.map((l) => ({ sale_line_id: l.id, quantity: qty[l.id] })),
        refund_method: method,
        refund_cents: refundCents,
        reason: reason.trim(),
      })
      for (const queryKey of [PRODUCTS_KEY, CUSTOMERS_KEY, ['day-book'], ['dashboard']]) void qc.invalidateQueries({ queryKey })
      toast.success(method === 'none' ? 'Return recorded. Goods are back on the shelf.' : `Return recorded. ${formatKes(refundCents)} ${REFUNDS.find((r) => r.key === method)!.label.toLowerCase()}.`)
      onReturned(updated)
    } catch (err) {
      setProblem(toProblem(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      onClose={onClose}
      title="Goods came back"
      description={`${sale.number} · ${sale.customer?.name ?? (sale.customer_name || 'Walk-in customer')}`}
      footer={
        <Button type="submit" form="return-form" busy={busy} disabled={returnable.length === 0} block>
          Record return
        </Button>
      }
    >
      <form id="return-form" onSubmit={submit} className="grid gap-5" noValidate>
        {returnable.length === 0 && <Notice tone="warn">Everything on this sale has already come back. Fabric cut from a roll can't be returned.</Notice>}
        {returnable.length > 0 && (
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-[14px] font-semibold text-plum-700">What came back?</legend>
            {returnable.map((l) => {
              const left = (l.quantity ?? 0) - l.returned_quantity
              return (
                <div key={l.id} className="rounded-2xl bg-white p-4">
                  <p className="font-semibold text-plum">{l.description}</p>
                  <p className="mb-3 text-[13px] text-ink-muted">
                    Sold {quantityLabel(l.quantity ?? 0, l.unit)} for {formatKes(l.total_cents)}
                    {l.returned_quantity > 0 && ` · ${l.returned_quantity} already back`}
                  </p>
                  <Stepper value={qty[l.id] ?? 0} min={0} max={left} onChange={(n) => setQty((q) => ({ ...q, [l.id]: n }))} label={`How many ${l.description} came back`} />
                </div>
              )
            })}
          </fieldset>
        )}
        <div>
          <p className="mb-2 text-[14px] font-semibold text-plum-700">Paid back how?</p>
          <ChoiceGrid label="Paid back how?" options={REFUNDS.filter((r) => r.key !== 'account' || sale.customer)} value={method} onChange={setMethod} />
        </div>
        {method !== 'none' && (
          <Field label="Amount" error={f.refund_cents} hint={chosen.length ? `Up to ${formatKes(max)}: what they paid for these pieces.` : 'Choose the pieces first.'}>
            {(a) => <UnitInput {...a} unit="KES" unitFirst value={refund ?? String(max / 100)} onChange={(e) => setRefund(e.target.value)} />}
          </Field>
        )}
        <Field label="Why did it come back?" error={f.reason}>
          {(a) => <Input {...a} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Wrong size for the window" />}
        </Field>
        {problem && !f.reason && !f.refund_cents && <ErrorNotice problem={problem} />}
      </form>
    </Sheet>
  )
}
