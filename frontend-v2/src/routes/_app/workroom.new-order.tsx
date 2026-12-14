import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Box, Ruler, Scissors, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toProblem, type ApiProblem } from '../../api/client'
import { api } from '../../api/endpoints'
import type { Customer, MoneyMethod, NewOrderLine, Roll, StockItem } from '../../api/types'
import { Stepper } from '../../components/Choice'
import { CustomerPicker } from '../../components/CustomerPicker'
import { Initials } from '../../components/Initials'
import { ButtonRow, ListSection, RowIcon } from '../../components/List'
import { MethodPicker } from '../../components/MethodPicker'
import { ProductPicker } from '../../components/ProductPicker'
import { RollPicker } from '../../components/RollPicker'
import { useToast } from '../../components/toast-context'
import { Button, ErrorNotice, Field, IconButton, Input, Textarea, UnitInput } from '../../components/ui'
import { shiftDate, todayInNairobi } from '../../day-book/dates'
import { Screen } from '../../layout/Screen'
import { scrollToFirstError } from '../../lib/scrollToError'
import { formatKes, formatMetres, formatPhone, metresToCm, shillingsToCents } from '../../lib/units'
import { refreshAfterOrder } from '../../workroom/orders'

export const Route = createFileRoute('/_app/workroom/new-order')({ component: NewOrder })

type DraftLine =
  | { key: number; kind: 'fabric'; roll: Roll; metres: string; amount: string; note: string }
  | { key: number; kind: 'product'; product: StockItem; quantity: number; amount: string }
  | { key: number; kind: 'work'; description: string; amount: string }

let seq = 0
const centsToInput = (cents: number) => String(Math.round(cents) / 100)

/** Made to measure: who it's for, what goes into it, when it's ready, and the deposit. */
function NewOrder() {
  const qc = useQueryClient()
  const toast = useToast()
  const navigate = useNavigate()
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [picking, setPicking] = useState<'customer' | 'roll' | 'product' | null>(null)
  const [lines, setLines] = useState<DraftLine[]>([])
  const [dueOn, setDueOn] = useState(() => shiftDate(todayInNairobi(), 7))
  const [note, setNote] = useState('')
  const [deposit, setDeposit] = useState('')
  const [method, setMethod] = useState<MoneyMethod>('cash')
  const [code, setCode] = useState('')
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const [busy, setBusy] = useState(false)
  const f = problem?.fields ?? {}

  const update = (key: number, patch: Partial<DraftLine>) => setLines((ls) => ls.map((l) => (l.key === key ? ({ ...l, ...patch } as DraftLine) : l)))
  const total = lines.reduce((sum, l) => sum + (shillingsToCents(l.amount) ?? 0), 0)
  const depositCents = deposit.trim() ? shillingsToCents(deposit) : 0

  async function submit(e: FormEvent) {
    e.preventDefault()
    const errors: Record<string, string> = {}
    if (!customer) errors.customer_id = 'Choose who the order is for.'
    const body: NewOrderLine[] = lines.map((l, i) => {
      const amount = shillingsToCents(l.amount)
      if (amount === null || l.amount.trim() === '') errors[`lines.${i}.total_cents`] = 'Enter the price for this line.'
      if (l.kind === 'fabric') {
        const cm = metresToCm(l.metres)
        if (cm === null || cm <= 0) errors[`lines.${i}.length_cm`] = 'How many metres?'
        return { kind: 'fabric', roll_id: l.roll.id, length_cm: cm ?? 0, total_cents: amount ?? 0, description: l.note.trim() || undefined }
      }
      if (l.kind === 'product') return { kind: 'product', stock_item_id: l.product.id, quantity: l.quantity, total_cents: amount ?? 0 }
      if (!l.description.trim()) errors[`lines.${i}.description`] = 'Describe the work.'
      return { kind: 'work', description: l.description.trim(), total_cents: amount ?? 0 }
    })
    if (lines.length === 0) errors.lines = 'Add what the customer ordered.'
    if (depositCents === null) errors['deposit.amount_cents'] = 'Enter the deposit in shillings.'
    if (Object.keys(errors).length || !customer) {
      setProblem({ status: 422, message: errors.customer_id ?? errors.lines ?? 'Please fix the highlighted fields.', fields: errors })
      scrollToFirstError('order-form')
      return
    }
    setBusy(true)
    setProblem(null)
    try {
      const order = await api.createOrder({
        customer_id: customer.id,
        due_on: dueOn,
        note: note.trim(),
        lines: body,
        deposit: depositCents ? { method, amount_cents: depositCents, mpesa_code: code.trim() || null } : null,
      })
      refreshAfterOrder(qc)
      toast.success(`Order ${order.number} taken${order.paid_cents ? ` with ${formatKes(order.paid_cents)} deposit` : ''}. Balance ${formatKes(order.balance_cents)}.`)
      void navigate({ to: '/workroom/orders/$orderId', params: { orderId: String(order.id) }, search: {}, replace: true })
    } catch (err) {
      setProblem(toProblem(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen
      title="New order"
      subtitle="Made to measure for one customer"
      back="/workroom"
      bottom={
        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1">
            <span className="block text-[12px] text-ink-muted">Order total</span>
            <span className="tabular block text-[20px] leading-tight font-bold text-plum">{formatKes(total)}</span>
          </p>
          <Button type="submit" form="order-form" busy={busy} className="shrink-0 px-6">
            Take order
          </Button>
        </div>
      }
    >
      <form id="order-form" onSubmit={submit} noValidate>
        <ListSection title="Customer">
          <ButtonRow
            onClick={() => setPicking('customer')}
            leading={customer ? <Initials name={customer.name} /> : undefined}
            title={customer ? customer.name : 'Choose the customer'}
            subtitle={customer ? (customer.phone ? formatPhone(customer.phone) : 'No phone saved: add one so you can call when it is ready.') : 'Search, or add a new one'}
          />
        </ListSection>

        <ListSection title="What did they order?">
          {lines.map((l, i) => (
            <div key={l.key} className="grid gap-3 px-4 py-3.5">
              <div className="flex items-start gap-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-plum">{l.kind === 'fabric' ? (l.roll.fabric?.display_name ?? 'Fabric') : l.kind === 'product' ? l.product.name : 'Work'}</span>
                  {l.kind === 'fabric' && (
                    <span className="block text-[13px] text-ink-muted">
                      Roll {l.roll.tag} · {formatMetres(l.roll.balance_cm)} left
                    </span>
                  )}
                </span>
                <IconButton label="Remove line" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>
                  <Trash2 className="size-5" />
                </IconButton>
              </div>
              {l.kind === 'fabric' && (
                <>
                  <Field label="Metres" error={f[`lines.${i}.length_cm`]}>
                    {(a) => (
                      <UnitInput
                        {...a}
                        unit="m"
                        value={l.metres}
                        onChange={(e) => {
                          // Suggest the price from the fabric's price per metre; staff can change it.
                          const cm = metresToCm(e.target.value)
                          const perM = l.roll.fabric?.retail_price_cents_per_m
                          update(l.key, perM && cm !== null ? { metres: e.target.value, amount: centsToInput((perM * cm) / 100) } : { metres: e.target.value })
                        }}
                      />
                    )}
                  </Field>
                  <Field label="For" hint="Optional, e.g. Sitting room">
                    {(a) => <Input {...a} value={l.note} onChange={(e) => update(l.key, { note: e.target.value })} />}
                  </Field>
                </>
              )}
              {l.kind === 'product' && (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[15px] font-semibold text-plum-700">How many</span>
                  <Stepper
                    label={`${l.product.name}: how many`}
                    value={l.quantity}
                    min={1}
                    onChange={(n) => update(l.key, { quantity: n, amount: l.product.price_cents !== null ? centsToInput(l.product.price_cents * n) : l.amount })}
                  />
                </div>
              )}
              {l.kind === 'work' && (
                <Field label="Work" error={f[`lines.${i}.description`]}>
                  {(a) => <Input {...a} value={l.description} onChange={(e) => update(l.key, { description: e.target.value })} placeholder="e.g. Sewing 3 window sets, 2.6 m drop" />}
                </Field>
              )}
              <Field label="Price" error={f[`lines.${i}.total_cents`]}>
                {(a) => <UnitInput {...a} unit="KES" unitFirst value={l.amount} onChange={(e) => update(l.key, { amount: e.target.value })} />}
              </Field>
            </div>
          ))}
          <ButtonRow onClick={() => setPicking('roll')} leading={<RowIcon tone="rose"><Ruler className="size-5" /></RowIcon>} title="Fabric from a roll" subtitle="Cut when work starts" />
          <ButtonRow onClick={() => setPicking('product')} leading={<RowIcon><Box className="size-5" /></RowIcon>} title="A product" subtitle="Rods, rings, ready-made" />
          <ButtonRow
            onClick={() => setLines((ls) => [...ls, { key: ++seq, kind: 'work', description: '', amount: '' }])}
            leading={<RowIcon><Scissors className="size-5" /></RowIcon>}
            title="Work"
            subtitle="Sewing, fitting, delivery"
          />
        </ListSection>
        {f.lines && <p className="-mt-3 mb-5 px-1 text-[13px] font-semibold text-danger">{f.lines}</p>}

        <div className="grid gap-4">
          <Field label="Ready by" error={f.due_on}>
            {(a) => <Input {...a} type="date" min={todayInNairobi()} value={dueOn} onChange={(e) => setDueOn(e.target.value)} />}
          </Field>
          <Field label="Deposit paid now" error={f['deposit.amount_cents']} hint={total && depositCents ? `Balance at collection: ${formatKes(total - depositCents)}` : 'Optional'}>
            {(a) => <UnitInput {...a} unit="KES" unitFirst value={deposit} onChange={(e) => setDeposit(e.target.value)} placeholder="e.g. 15,000" />}
          </Field>
          {depositCents ? <MethodPicker methods={['cash', 'send_money', 'paybill']} value={method} onChange={setMethod} code={code} onCode={setCode} codeError={f['deposit.mpesa_code']} /> : null}
          <Field label="Measurements and notes" hint="Optional: window sizes, style, lining…">
            {(a) => <Textarea {...a} rows={3} value={note} onChange={(e) => setNote(e.target.value)} />}
          </Field>
          {problem && !Object.keys(f).some((k) => k.startsWith('lines.') || k.startsWith('deposit.')) && <ErrorNotice problem={problem} />}
        </div>
      </form>

      {picking === 'customer' && (
        <CustomerPicker
          onClose={() => setPicking(null)}
          onPick={(c) => {
            setCustomer(c)
            setPicking(null)
          }}
        />
      )}
      {picking === 'roll' && (
        <RollPicker
          title="Fabric from which roll?"
          onClose={() => setPicking(null)}
          onPick={(roll) => {
            setLines((ls) => [...ls, { key: ++seq, kind: 'fabric', roll, metres: '', amount: '', note: '' }])
            setPicking(null)
          }}
        />
      )}
      {picking === 'product' && (
        <ProductPicker
          onClose={() => setPicking(null)}
          onPick={(p) => {
            setLines((ls) => [...ls, { key: ++seq, kind: 'product', product: p, quantity: 1, amount: p.price_cents !== null ? centsToInput(p.price_cents) : '' }])
            setPicking(null)
          }}
        />
      )}
    </Screen>
  )
}
