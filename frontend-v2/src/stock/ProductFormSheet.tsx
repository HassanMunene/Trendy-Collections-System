import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { toProblem, type ApiProblem } from '../api/client'
import { api } from '../api/endpoints'
import type { StockItem } from '../api/types'
import { useCan } from '../auth/useMe'
import { useToast } from '../components/toast-context'
import { Button, ErrorNotice, Field, Input, Notice, Select, Textarea, UnitInput } from '../components/ui'
import { Sheet } from '../layout/Sheet'
import { productName, useProductCategories } from '../lib/useCatalogue'
import { useLookups } from '../lib/useLookups'
import { shillingsToCents } from '../lib/units'
import { refreshStock } from './invalidate'
import { TermSelect } from './TermSelect'

const centsToInput = (cents: number | null | undefined) => (cents === null || cents === undefined ? '' : String(cents / 100))

/** Add a product, or edit one: kind, colour, type, asking price. */
export function ProductFormSheet({ product, onClose, onSaved }: { product: StockItem | null; onClose: () => void; onSaved: (p: StockItem) => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const categories = useProductCategories()
  const lookups = useLookups()
  const canReceive = useCan('receive_stock')
  const canSeeCosts = useCan('view_costs')
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState({
    category: product?.category ? String(product.category.id) : '',
    colour: product?.colour ? String(product.colour.id) : '',
    variant: product?.variant ?? '',
    price: centsToInput(product?.price_cents),
    cost: centsToInput(product?.cost_cents),
    opening: '',
    reorder: product?.reorder_level == null ? '' : String(product.reorder_level),
    notes: product?.notes ?? '',
    active: product?.active ?? true,
  })
  const set = <K extends keyof typeof draft>(k: K, v: (typeof draft)[K]) => setDraft((d) => ({ ...d, [k]: v }))
  const f = problem?.fields ?? {}

  const category = categories.data?.find((c) => String(c.id) === draft.category)
  const colour = lookups.data?.colours.find((c) => String(c.id) === draft.colour)
  const preview = category ? productName(category.name, colour?.name, draft.variant) : ''

  async function submit(e: FormEvent) {
    e.preventDefault()
    setProblem(null)
    const errors: Record<string, string> = {}
    const price = draft.price.trim() ? shillingsToCents(draft.price) : null
    const cost = draft.cost.trim() ? shillingsToCents(draft.cost) : null
    const opening = draft.opening.trim() ? Number(draft.opening) : 0
    if (!category) errors.product_category_id = 'Choose what kind of product this is.'
    if (draft.price.trim() && price === null) errors.price_cents = 'Enter the asking price in shillings, e.g. 2,200'
    if (draft.cost.trim() && cost === null) errors.cost_cents = 'Enter the cost in shillings.'
    if (!Number.isInteger(opening) || opening < 0) errors.opening_quantity = 'Enter a whole number, e.g. 6'
    if (draft.reorder.trim() && (!Number.isInteger(Number(draft.reorder)) || Number(draft.reorder) < 0)) errors.reorder_level = 'Enter a whole number.'
    if (Object.keys(errors).length) {
      setProblem({ status: 422, message: 'Please fix the highlighted fields.', fields: errors })
      return
    }
    const body: Record<string, unknown> = {
      product_category_id: Number(draft.category),
      colour_id: draft.colour ? Number(draft.colour) : null,
      variant: draft.variant.trim(),
      price_cents: price,
      reorder_level: draft.reorder.trim() ? Number(draft.reorder) : null,
      notes: draft.notes.trim(),
    }
    if (canSeeCosts) body.cost_cents = cost ?? 0
    if (product) body.active = draft.active
    else if (opening > 0) body.opening_quantity = opening

    setBusy(true)
    try {
      const saved = product ? await api.updateProduct(product.id, body) : await api.createProduct(body)
      refreshStock(qc)
      toast.success(product ? 'Product saved.' : `${saved.name} added.`)
      onSaved(saved)
    } catch (err) {
      setProblem(toProblem(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      onClose={onClose}
      title={product ? 'Edit product' : 'Add a product'}
      description="One product per kind, colour and type, e.g. a grey blackout window curtain."
      footer={
        <Button type="submit" form="product-form" busy={busy} block>
          Save product
        </Button>
      }
    >
      <form id="product-form" onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="What is it?" error={f.product_category_id}>
          {(a) => (
            <Select {...a} value={draft.category} onChange={(e) => set('category', e.target.value)}>
              <option value="">Choose…</option>
              {categories.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.tracks_stock ? `sold by the ${c.unit}` : 'service'})
                </option>
              ))}
            </Select>
          )}
        </Field>
        <TermSelect type="colours" label="Colour" terms={lookups.data?.colours ?? []} value={draft.colour} onChange={(v) => set('colour', v)} error={f.colour_id} />
        <Field label="Type, pattern or size" error={f.variant} hint="Optional, e.g. Blackout, Mizimizi, Big size, 3 m gold">
          {(a) => <Input {...a} value={draft.variant} onChange={(e) => set('variant', e.target.value)} />}
        </Field>
        {preview && (
          <Notice>
            Staff will see it as <strong>{preview}</strong>.
          </Notice>
        )}
        <Field label="Asking price" error={f.price_cents} hint={`${category ? `Per ${category.unit}. ` : ''}Staff can agree a different price at the counter.`}>
          {(a) => <UnitInput {...a} unit="KES" unitFirst value={draft.price} onChange={(e) => set('price', e.target.value)} placeholder="e.g. 2,200" />}
        </Field>
        {canSeeCosts && (
          <Field label="Cost per unit" error={f.cost_cents} hint="Optional. Only the owner and manager see this.">
            {(a) => <UnitInput {...a} unit="KES" unitFirst value={draft.cost} onChange={(e) => set('cost', e.target.value)} />}
          </Field>
        )}
        {category?.tracks_stock !== false && !product && canReceive && (
          <Field label="How many are on the shelf now?" error={f.opening_quantity} hint="Optional. Count them once; sewing and sales keep it right after that.">
            {(a) => <Input {...a} type="number" inputMode="numeric" min={0} step={1} value={draft.opening} onChange={(e) => set('opening', e.target.value)} placeholder="e.g. 6" />}
          </Field>
        )}
        {category?.tracks_stock !== false && (
          <Field label="Warn me when down to" error={f.reorder_level} hint="Optional">
            {(a) => <Input {...a} type="number" inputMode="numeric" min={0} step={1} value={draft.reorder} onChange={(e) => set('reorder', e.target.value)} placeholder="e.g. 2" />}
          </Field>
        )}
        <Field label="Notes" error={f.notes} hint="Optional">
          {(a) => <Textarea {...a} rows={2} value={draft.notes} onChange={(e) => set('notes', e.target.value)} />}
        </Field>
        {product && (
          <label className="flex min-h-12 items-center gap-3 rounded-2xl bg-white px-4 text-[15px]">
            <input type="checkbox" className="size-5 accent-rose" checked={draft.active} onChange={(e) => set('active', e.target.checked)} />
            Show at the counter
          </label>
        )}
        {problem && <ErrorNotice problem={problem} />}
      </form>
    </Sheet>
  )
}
