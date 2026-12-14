import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { toProblem, type ApiProblem } from '../api/client'
import { api } from '../api/endpoints'
import type { Approval, PaymentMethod } from '../api/types'
import { Stepper } from '../components/Choice'
import { MethodPicker } from '../components/MethodPicker'
import { useToast } from '../components/toast-context'
import { Button, ErrorNotice, Field, UnitInput } from '../components/ui'
import { Sheet } from '../layout/Sheet'
import { CUSTOMERS_KEY, PRODUCTS_KEY } from '../lib/useCatalogue'
import { formatKes, quantityLabel, shillingsToCents } from '../lib/units'
import { APPROVALS_KEY } from './approvals'

interface SettleLine {
  returned: number
  sold: number
  total: string | null
}

/** The shop brings back what didn't sell and pays for what did. Part settlements are fine. */
export function SettleSheet({ approval, onClose, onSettled }: { approval: Approval; onClose: () => void; onSettled: (a: Approval) => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const out = (approval.lines ?? []).filter((l) => l.outstanding > 0)
  const [lines, setLines] = useState<Record<number, SettleLine>>(() => Object.fromEntries(out.map((l) => [l.id, { returned: 0, sold: 0, total: null }])))
  const [method, setMethod] = useState<PaymentMethod>('account')
  const [code, setCode] = useState('')
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const [busy, setBusy] = useState(false)
  const f = problem?.fields ?? {}

  const update = (id: number, patch: Partial<SettleLine>) => setLines((ls) => ({ ...ls, [id]: { ...ls[id], ...patch } }))
  const lineTotal = (id: number) => {
    const l = lines[id]
    const line = out.find((o) => o.id === id)!
    if (l.total !== null) return shillingsToCents(l.total)
    return line.unit_price_cents === null ? null : line.unit_price_cents * l.sold
  }
  const soldTotal = out.reduce((sum, l) => sum + (lines[l.id].sold > 0 ? (lineTotal(l.id) ?? 0) : 0), 0)
  const anySold = out.some((l) => lines[l.id].sold > 0)
  const all = (kind: 'returned' | 'sold') => setLines(Object.fromEntries(out.map((l) => [l.id, { returned: kind === 'returned' ? l.outstanding : 0, sold: kind === 'sold' ? l.outstanding : 0, total: null }])))

  async function submit(e: FormEvent) {
    e.preventDefault()
    const errors: Record<string, string> = {}
    out.forEach((l, i) => {
      if (lines[l.id].sold > 0 && lineTotal(l.id) === null) errors[`lines.${i}.total_cents`] = 'Enter the agreed amount.'
    })
    if (Object.keys(errors).length) {
      setProblem({ status: 422, message: 'Please fix the highlighted fields.', fields: errors })
      return
    }
    const body = out
      .map((l) => ({ approval_line_id: l.id, returned: lines[l.id].returned, sold: lines[l.id].sold, total_cents: lines[l.id].sold > 0 ? lineTotal(l.id) : null }))
      .filter((l) => l.returned + l.sold > 0)
    if (body.length === 0) {
      setProblem({ status: 422, message: 'Enter what came back or what was sold.', fields: {} })
      return
    }
    setBusy(true)
    setProblem(null)
    try {
      const result = await api.settleApproval(approval.id, {
        lines: body,
        payments: anySold && soldTotal > 0 ? [{ method, amount_cents: soldTotal, mpesa_code: code.trim() || null }] : [],
      })
      for (const queryKey of [APPROVALS_KEY, PRODUCTS_KEY, CUSTOMERS_KEY, ['stock-item'], ['day-book'], ['dashboard']]) void qc.invalidateQueries({ queryKey: [...queryKey] })
      toast.success(result.data.status === 'closed' ? `${approval.number} is settled.` : `${approval.number} updated. ${result.data.pieces_out} still out.`)
      onSettled(result.data)
    } catch (err) {
      setProblem(toProblem(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      onClose={onClose}
      title="What came back, what was sold?"
      description={`${approval.customer?.name} · ${approval.number}`}
      footer={
        <Button type="submit" form="settle-form" busy={busy} block>
          {anySold ? `Save · sale of ${formatKes(soldTotal)}` : 'Save'}
        </Button>
      }
    >
      <form id="settle-form" onSubmit={submit} className="grid gap-4" noValidate>
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="secondary" onClick={() => all('returned')}>
            All came back
          </Button>
          <Button type="button" variant="secondary" onClick={() => all('sold')}>
            All were sold
          </Button>
        </div>

        {out.map((l, i) => {
          const s = lines[l.id]
          const left = l.outstanding - s.returned - s.sold
          return (
            <fieldset key={l.id} className="grid gap-3 rounded-3xl bg-white p-4">
              <legend className="sr-only">{l.name}</legend>
              <p className="text-[16px] font-semibold text-plum">
                {l.name} <span className="font-normal text-ink-muted">· {quantityLabel(l.outstanding, l.unit)} out</span>
              </p>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[15px] font-semibold text-plum-700">Came back</span>
                <Stepper label={`${l.name}: came back`} value={s.returned} min={0} max={s.returned + left} onChange={(n) => update(l.id, { returned: n })} />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[15px] font-semibold text-plum-700">Sold</span>
                <Stepper label={`${l.name}: sold`} value={s.sold} min={0} max={s.sold + left} onChange={(n) => update(l.id, { sold: n, total: null })} />
              </div>
              {s.sold > 0 && (
                <Field label="Agreed amount for the sold pieces" error={f[`lines.${i}.total_cents`]} hint={l.unit_price_cents !== null ? `${formatKes(l.unit_price_cents)} each was agreed.` : undefined}>
                  {(a) => (
                    <UnitInput {...a} unit="KES" unitFirst value={s.total ?? (l.unit_price_cents !== null ? String((l.unit_price_cents * s.sold) / 100) : '')} onChange={(e) => update(l.id, { total: e.target.value })} />
                  )}
                </Field>
              )}
              {left > 0 && <p className="text-[13px] text-ink-muted">{left} will stay out with them.</p>}
            </fieldset>
          )
        })}

        {anySold && soldTotal > 0 && (
          <div>
            <p className="mb-2 text-[15px] font-semibold text-plum-700">How are they paying {formatKes(soldTotal)}?</p>
            <MethodPicker methods={['account', 'cash', 'send_money', 'paybill']} value={method} onChange={setMethod} code={code} onCode={setCode} codeError={f['payments.0.mpesa_code']} />
          </div>
        )}
        {problem && !Object.keys(f).some((k) => k.startsWith('lines.') || k.startsWith('payments.0.mpesa')) && <ErrorNotice problem={problem.fields.payments ? { ...problem, message: problem.fields.payments } : problem} />}
      </form>
    </Sheet>
  )
}
