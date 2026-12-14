import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toProblem, type ApiProblem } from '../../api/client'
import { api } from '../../api/endpoints'
import type { Customer, StockItem } from '../../api/types'
import { Stepper, Swatch } from '../../components/Choice'
import { CustomerPicker } from '../../components/CustomerPicker'
import { Initials } from '../../components/Initials'
import { ButtonRow, ListSection } from '../../components/List'
import { SearchInput } from '../../components/SearchInput'
import { useToast } from '../../components/toast-context'
import { Button, ErrorNotice, Field, IconButton, Input, Loading, UnitInput } from '../../components/ui'
import { APPROVALS_KEY } from '../../customers/approvals'
import { Screen } from '../../layout/Screen'
import { scrollToFirstError } from '../../lib/scrollToError'
import { Sheet } from '../../layout/Sheet'
import { PRODUCTS_KEY, useProducts } from '../../lib/useCatalogue'
import { formatDate, formatKes, quantityLabel, shillingsToCents } from '../../lib/units'

export const Route = createFileRoute('/_app/customers/send-out')({ component: SendOut })

interface Line {
  product: StockItem
  quantity: number
  price: string
}

/** A neighbouring shop takes goods to try selling. They leave the shelf now and are due back in a week. */
function SendOut() {
  const qc = useQueryClient()
  const toast = useToast()
  const navigate = useNavigate()
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [pickingCustomer, setPickingCustomer] = useState(false)
  const [pickingProduct, setPickingProduct] = useState(false)
  const [lines, setLines] = useState<Line[]>([])
  const [note, setNote] = useState('')
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const [busy, setBusy] = useState(false)
  const f = problem?.fields ?? {}

  const pieces = lines.reduce((s, l) => s + l.quantity, 0)
  const value = lines.reduce((s, l) => s + l.quantity * ((l.price.trim() ? shillingsToCents(l.price) : l.product.price_cents) ?? 0), 0)
  const update = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)))

  async function submit(e: FormEvent) {
    e.preventDefault()
    const errors: Record<string, string> = {}
    if (!customer) errors.customer_id = 'Choose the shop taking the goods.'
    if (lines.length === 0) errors.lines = 'Add what is going out.'
    const body = lines.map((l, i) => {
      const price = l.price.trim() ? shillingsToCents(l.price) : null
      if (l.price.trim() && price === null) errors[`lines.${i}.unit_price_cents`] = 'Enter shillings.'
      return { stock_item_id: l.product.id, quantity: l.quantity, unit_price_cents: price }
    })
    if (Object.keys(errors).length || !customer) {
      setProblem({ status: 422, message: errors.customer_id ?? errors.lines ?? 'Please fix the highlighted fields.', fields: errors })
      scrollToFirstError('send-out-form')
      return
    }
    setBusy(true)
    setProblem(null)
    try {
      const a = await api.issueApproval({ customer_id: customer.id, note: note.trim(), lines: body })
      for (const queryKey of [APPROVALS_KEY, PRODUCTS_KEY, ['stock-item'], ['dashboard']]) void qc.invalidateQueries({ queryKey: [...queryKey] })
      toast.success(`${a.number}: ${a.pieces_out} pieces out with ${customer.name} until ${formatDate(a.due_on)}.`)
      void navigate({ to: '/customers/approvals/$approvalId', params: { approvalId: String(a.id) }, search: { tab: 'approvals' }, replace: true })
    } catch (err) {
      setProblem(toProblem(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen
      title="Send goods out"
      subtitle="They come off the shelf now; due back or paid for within a week"
      back="/customers"
      bottom={
        <div className="flex items-center gap-3">
          <p className="tabular min-w-0 flex-1 text-[14px] text-ink-muted">
            {pieces > 0 ? (
              <>
                <strong className="text-plum">{pieces}</strong> {pieces === 1 ? 'piece' : 'pieces'} · {formatKes(value)}
              </>
            ) : (
              'Nothing added yet'
            )}
          </p>
          <Button type="submit" form="send-out-form" busy={busy} className="shrink-0 px-6">
            Send out
          </Button>
        </div>
      }
    >
      <form id="send-out-form" onSubmit={submit} noValidate>
        <ListSection title="Shop">
          <ButtonRow
            onClick={() => setPickingCustomer(true)}
            leading={customer ? <Initials name={customer.name} /> : undefined}
            title={customer ? customer.name : 'Choose the shop'}
            subtitle={customer ? customer.stall || undefined : 'e.g. BS 60, or add a new one'}
          />
        </ListSection>

        <ListSection title="What is going out">
          {lines.map((l, i) => (
            <div key={l.product.id} className="grid gap-3 px-4 py-3.5">
              <div className="flex items-center gap-3">
                <Swatch name={l.product.colour?.name} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-plum">{l.product.name}</span>
                  <span className="block text-[13px] text-ink-muted">{quantityLabel(l.product.quantity, l.product.unit)} on the shelf</span>
                </span>
                <IconButton label={`Remove ${l.product.name}`} onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>
                  <Trash2 className="size-5" />
                </IconButton>
              </div>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <Stepper label={`${l.product.name}: how many`} value={l.quantity} min={1} max={l.product.quantity} onChange={(n) => update(i, { quantity: n })} />
                <Field label="Price each" error={f[`lines.${i}.unit_price_cents`] ?? f[`lines.${i}.quantity`]} className="w-36">
                  {(a) => <UnitInput {...a} unit="KES" unitFirst value={l.price} placeholder={l.product.price_cents !== null ? String(l.product.price_cents / 100) : ''} onChange={(e) => update(i, { price: e.target.value })} />}
                </Field>
              </div>
            </div>
          ))}
          <ButtonRow onClick={() => setPickingProduct(true)} title={<span className="text-rose-dark">+ Add a product</span>} chevron={false} />
        </ListSection>
        <p className="-mt-3 mb-5 px-1 text-[13px] text-ink-muted">Price each is what you agreed for any they sell. Left empty, it is the asking price.</p>

        <Field label="Note" hint="Optional">
          {(a) => <Input {...a} value={note} onChange={(e) => setNote(e.target.value)} />}
        </Field>
        {problem && !Object.keys(f).some((k) => k.startsWith('lines.')) && (
          <div className="mt-4">
            <ErrorNotice problem={problem} />
          </div>
        )}
      </form>

      {pickingCustomer && (
        <CustomerPicker
          onClose={() => setPickingCustomer(false)}
          onPick={(c) => {
            setCustomer(c)
            setPickingCustomer(false)
          }}
        />
      )}
      {pickingProduct && (
        <ProductPicker
          exclude={lines.map((l) => l.product.id)}
          onClose={() => setPickingProduct(false)}
          onPick={(p) => {
            setLines((ls) => [...ls, { product: p, quantity: 1, price: '' }])
            setPickingProduct(false)
          }}
        />
      )}
    </Screen>
  )
}

function ProductPicker({ exclude, onPick, onClose }: { exclude: number[]; onPick: (p: StockItem) => void; onClose: () => void }) {
  const products = useProducts()
  const [q, setQ] = useState('')
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = (products.data ?? []).filter((p) => p.tracks_stock && p.quantity > 0 && !exclude.includes(p.id) && words.every((w) => p.name.toLowerCase().includes(w)))
  return (
    <Sheet onClose={onClose} title="Which product?">
      <div className="sticky top-0 z-10 -mx-5 bg-blush-100 px-5 pb-3">
        <SearchInput value={q} onChange={setQ} placeholder="Colour or type" aria-label="Search products" />
      </div>
      {products.isLoading && <Loading />}
      {products.data && shown.length === 0 && <p className="py-6 text-center text-[14px] text-ink-muted">Nothing on the shelf matches.</p>}
      {shown.length > 0 && (
        <ListSection>
          {shown.map((p) => (
            <ButtonRow
              key={p.id}
              onClick={() => onPick(p)}
              leading={<Swatch name={p.colour?.name} />}
              title={p.name}
              subtitle={p.price_cents !== null ? `${formatKes(p.price_cents)} each` : undefined}
              trailing={<span className="tabular text-[14px] font-semibold text-plum">{p.quantity} left</span>}
              chevron={false}
            />
          ))}
        </ListSection>
      )}
    </Sheet>
  )
}
