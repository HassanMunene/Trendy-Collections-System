import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { toProblem, type ApiProblem } from '../api/client'
import { api } from '../api/endpoints'
import type { Customer, MoneyMethod } from '../api/types'
import { MethodPicker } from '../components/MethodPicker'
import { useToast } from '../components/toast-context'
import { Button, ErrorNotice, Field, Input, UnitInput } from '../components/ui'
import { Sheet } from '../layout/Sheet'
import { CUSTOMERS_KEY } from '../lib/useCatalogue'
import { formatKes, shillingsToCents } from '../lib/units'

/** A customer paying off what they took on "to pay". Part payments are fine. */
export function AccountPaymentSheet({ customer, onClose }: { customer: Customer; onClose: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [amount, setAmount] = useState(String(customer.owed_cents / 100))
  const [method, setMethod] = useState<MoneyMethod>('cash')
  const [code, setCode] = useState('')
  const [note, setNote] = useState('')
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const [busy, setBusy] = useState(false)
  const f = problem?.fields ?? {}

  async function submit(e: FormEvent) {
    e.preventDefault()
    const cents = shillingsToCents(amount)
    if (cents === null || cents <= 0) {
      setProblem({ status: 422, message: 'Please fix the highlighted fields.', fields: { amount_cents: 'Enter the amount paid, e.g. 2,000' } })
      return
    }
    setBusy(true)
    setProblem(null)
    try {
      const paid = await api.payAccount(customer.id, { method, amount_cents: cents, mpesa_code: code.trim() || null, note: note.trim() })
      for (const queryKey of [CUSTOMERS_KEY, ['day-book'], ['dashboard']]) void qc.invalidateQueries({ queryKey: [...queryKey] })
      toast.success(paid.owed_after_cents ? `${formatKes(cents)} received. ${customer.name} still owes ${formatKes(paid.owed_after_cents)}.` : `${formatKes(cents)} received. ${customer.name} is fully paid up.`)
      onClose()
    } catch (err) {
      setProblem(toProblem(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      onClose={onClose}
      title="Record a payment"
      description={`${customer.name} owes ${formatKes(customer.owed_cents)}`}
      footer={
        <Button type="submit" form="account-payment-form" busy={busy} block>
          Save payment
        </Button>
      }
    >
      <form id="account-payment-form" onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="Amount paid" error={f.amount_cents} hint="Part payments are fine.">
          {(a) => <UnitInput {...a} unit="KES" unitFirst value={amount} onChange={(e) => setAmount(e.target.value)} onFocus={(e) => e.target.select()} />}
        </Field>
        <MethodPicker methods={['cash', 'send_money', 'paybill']} value={method} onChange={setMethod} code={code} onCode={setCode} codeError={f.mpesa_code} />
        <Field label="Note" hint="Optional">
          {(a) => <Input {...a} value={note} onChange={(e) => setNote(e.target.value)} />}
        </Field>
        {problem && !f.amount_cents && !f.mpesa_code && <ErrorNotice problem={problem} />}
      </form>
    </Sheet>
  )
}
