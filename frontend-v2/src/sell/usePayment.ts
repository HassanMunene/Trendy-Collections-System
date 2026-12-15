import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { toProblem, type ApiProblem } from '../api/client'
import { api } from '../api/endpoints'
import type { PaymentMethod, Sale, SaleBody } from '../api/types'
import { useToast } from '../components/toast-context'
import { CUSTOMERS_KEY, PRODUCTS_KEY } from '../lib/useCatalogue'
import { formatKes, shillingsToCents } from '../lib/units'
import { basketTotal, type Basket } from './basket'

export interface PaymentDraft {
  method: PaymentMethod
  amount: string
  code: string
}

export const ALL_METHODS = ['cash', 'send_money', 'paybill', 'account'] as const

/**
 * The payment part of a sale: how it was paid, split payments, and the call that records it.
 * Shared by the phone sheet and the laptop counter so both behave the same.
 */
export function usePayment(sale: Basket, onRecorded: (sale: Sale) => void) {
  const qc = useQueryClient()
  const toast = useToast()
  const { lines, customer, walkInName } = sale
  const total = basketTotal(lines)
  const [payments, setPayments] = useState<PaymentDraft[]>([{ method: 'cash', amount: '', code: '' }])
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const [busy, setBusy] = useState(false)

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
  const removePayment = (i: number) => setPayments((ps) => ps.filter((_, j) => j !== i))
  const addPayment = () =>
    setPayments((ps) => {
      // Freeze what the current last payment covers; the new one takes the rest.
      const fixed = ps.map((p, j) => (j === ps.length - 1 && p.amount.trim() === '' && split ? { ...p, amount: String((amounts[j] ?? 0) / 100) } : p))
      return [...fixed, { method: fixed[fixed.length - 1].method === 'cash' ? 'send_money' : 'cash', amount: '', code: '' }]
    })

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

  return {
    payments,
    problem,
    busy,
    total,
    split,
    amounts,
    othersTotal,
    remaining,
    update,
    removePayment,
    addPayment,
    submit,
    canRecord: lines.length > 0,
  }
}

export type PaymentState = ReturnType<typeof usePayment>
