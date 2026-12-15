import { useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api } from '../api/endpoints'
import type { Customer, Roll, StockItem } from '../api/types'
import { Stepper } from '../components/Choice'
import { Button, Field, UnitInput } from '../components/ui'
import { Sheet } from '../layout/Sheet'
import { cmToMetreInput, formatDate, formatKes, formatMetres, metresToCm, quantityLabel, shillingsToCents } from '../lib/units'
import { newLineKey, productTitle, type BasketLine } from './basket'

type ProductLine = Extract<BasketLine, { kind: 'product' }>
type FabricLine = Extract<BasketLine, { kind: 'fabric' }>

/** How many, and the price agreed at the counter. The asking price is filled in to start with. */
export function ProductLineSheet({
  product,
  line,
  available,
  customer,
  onSave,
  onRemove,
  onClose,
}: {
  product: StockItem
  line?: ProductLine
  available: number
  customer: Customer | null
  onSave: (l: BasketLine) => void
  onRemove?: () => void
  onClose: () => void
}) {
  const [quantity, setQuantity] = useState(line?.quantity ?? 1)
  const [amount, setAmount] = useState(line ? String(line.amountCents / 100) : '')
  const [touched, setTouched] = useState(Boolean(line))
  const [error, setError] = useState<string>()
  const max = product.tracks_stock ? available : undefined

  const asking = product.price_cents === null ? null : product.price_cents * quantity
  const shown = touched ? amount : asking === null ? '' : String(asking / 100)
  const shownCents = shown.trim() === '' ? null : shillingsToCents(shown)
  const below = asking !== null && shownCents !== null ? asking - shownCents : 0

  const hint = useQuery({
    queryKey: ['price-hint', product.id, customer?.id ?? null],
    queryFn: () => api.priceHint(product.id, customer?.id),
    staleTime: 60_000,
  })

  function submit(e: FormEvent) {
    e.preventDefault()
    if (shownCents === null) {
      setError('Enter the agreed amount, e.g. 2,200')
      return
    }
    onSave({ key: line?.key ?? newLineKey(), kind: 'product', product, quantity, amountCents: shownCents })
  }

  const howMany = product.unit === 'set' ? 'How many windows (sets)?' : `How many? (${product.unit})`

  return (
    <Sheet
      onClose={onClose}
      title={productTitle(product)}
      description={[product.category?.name, product.tracks_stock ? `${quantityLabel(available, product.unit)} available` : null].filter(Boolean).join(' · ')}
      footer={
        <div className="flex gap-2">
          {onRemove && (
            <Button variant="secondary" onClick={onRemove}>
              Remove
            </Button>
          )}
          <Button type="submit" form="line-form" className="flex-1">
            {line ? 'Update' : 'Add to sale'}
          </Button>
        </div>
      }
    >
      <form id="line-form" onSubmit={submit} className="grid gap-5" noValidate>
        <div>
          <p className="mb-1.5 text-[14px] font-semibold text-plum-700">{howMany}</p>
          <Stepper value={quantity} min={1} max={max} onChange={setQuantity} label="Quantity" />
        </div>
        <Field
          label="Agreed amount"
          error={error}
          hint={asking === null ? 'No asking price set; type what was agreed.' : `Asking ${formatKes(asking)}${quantity > 1 ? ` (${formatKes(product.price_cents)} each)` : ''}.`}
        >
          {(a) => (
            <UnitInput
              {...a}
              unit="KES"
              unitFirst
              value={shown}
              onChange={(e) => {
                setTouched(true)
                setAmount(e.target.value)
              }}
              onFocus={(e) => e.target.select()}
            />
          )}
        </Field>
        {below > 0 && <p className="-mt-3 text-[14px] font-semibold text-warn">{formatKes(below)} below asking.</p>}

        {hint.data && (hint.data.customer_last || hint.data.recent.length > 0) && (
          <div className="rounded-2xl bg-white p-4 text-[14px]">
            {hint.data.customer_last && (
              <p className="font-semibold text-plum">
                {hint.data.customer} paid {formatKes(hint.data.customer_last.unit_cents)} each last time ({formatDate(hint.data.customer_last.sold_at)}).
              </p>
            )}
            {hint.data.recent.length > 0 && <p className="mt-1 text-ink-muted">Recent prices: {hint.data.recent.map((r) => formatKes(r.unit_cents).replace('KES ', '')).join(', ')}</p>}
          </div>
        )}
      </form>
    </Sheet>
  )
}

/** Metres cut from a roll, and the price agreed. */
export function FabricLineSheet({
  roll,
  line,
  availableCm,
  onSave,
  onRemove,
  onClose,
}: {
  roll: Roll
  line?: FabricLine
  /** Metres on the roll that this line may use: what is left, plus what this line already holds. */
  availableCm?: number
  onSave: (l: BasketLine) => void
  onRemove?: () => void
  onClose: () => void
}) {
  const leftCm = availableCm ?? roll.balance_cm
  const [metres, setMetres] = useState(line ? cmToMetreInput(line.lengthCm) : '')
  const [amount, setAmount] = useState(line ? String(line.amountCents / 100) : '')
  const [touched, setTouched] = useState(Boolean(line))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const perMetre = roll.fabric?.retail_price_cents_per_m ?? null
  const cm = metresToCm(metres)
  const asking = perMetre !== null && cm !== null ? Math.round((perMetre * cm) / 100) : null
  const shown = touched ? amount : asking === null ? '' : String(asking / 100)

  function submit(e: FormEvent) {
    e.preventDefault()
    const next: Record<string, string> = {}
    const cents = shown.trim() === '' ? null : shillingsToCents(shown)
    if (cm === null || cm <= 0) next.metres = 'Enter the length, e.g. 2.5'
    else if (cm > leftCm) next.metres = `Roll ${roll.tag} only has ${formatMetres(leftCm)}.`
    if (cents === null) next.amount = 'Enter the agreed amount.'
    setErrors(next)
    if (Object.keys(next).length || cm === null || cents === null) return
    onSave({ key: line?.key ?? newLineKey(), kind: 'fabric', roll, lengthCm: cm, amountCents: cents })
  }

  return (
    <Sheet
      onClose={onClose}
      title={roll.fabric?.display_name ?? `Roll ${roll.tag}`}
      description={`Roll ${roll.tag} · ${formatMetres(leftCm)} left`}
      footer={
        <div className="flex gap-2">
          {onRemove && (
            <Button variant="secondary" onClick={onRemove}>
              Remove
            </Button>
          )}
          <Button type="submit" form="fabric-line-form" className="flex-1">
            {line ? 'Update' : 'Add to sale'}
          </Button>
        </div>
      }
    >
      <form id="fabric-line-form" onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="Length" error={errors.metres}>
          {(a) => <UnitInput {...a} unit="m" value={metres} onChange={(e) => setMetres(e.target.value)} placeholder="e.g. 2.5" />}
        </Field>
        <Field
          label="Agreed amount"
          error={errors.amount}
          hint={perMetre === null ? 'No price per metre is set. Type the amount agreed.' : `Asking ${formatKes(perMetre)} per metre${asking !== null ? ` = ${formatKes(asking)}` : ''}.`}
        >
          {(a) => (
            <UnitInput
              {...a}
              unit="KES"
              unitFirst
              value={shown}
              onChange={(e) => {
                setTouched(true)
                setAmount(e.target.value)
              }}
            />
          )}
        </Field>
      </form>
    </Sheet>
  )
}
