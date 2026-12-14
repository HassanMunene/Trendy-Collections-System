import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { toProblem, type ApiProblem } from '../api/client'
import { api } from '../api/endpoints'
import type { StockItem } from '../api/types'
import { useToast } from '../components/toast-context'
import { Button, ErrorNotice, Field, Input, Select, Textarea, UnitInput } from '../components/ui'
import { Sheet } from '../layout/Sheet'
import { useLookups } from '../lib/useLookups'
import { shillingsToCents } from '../lib/units'
import { refreshStock } from './invalidate'

const UNITS = [
  { value: 'pcs', label: 'Pieces' },
  { value: 'm', label: 'Metres' },
  { value: 'kg', label: 'Kilograms' },
  { value: 'pack', label: 'Packs' },
  { value: 'box', label: 'Boxes' },
  { value: 'set', label: 'Sets' },
  { value: 'roll', label: 'Rolls' },
]

/** Something the shop uses rather than sells: hangers, hooks, tape, lining. */
export function SupplyFormSheet({ onClose, onSaved }: { onClose: () => void; onSaved: (item: StockItem) => void }) {
  const lookups = useLookups()
  const qc = useQueryClient()
  const toast = useToast()
  const [draft, setDraft] = useState({ name: '', sku: '', unit: 'pcs', quantity: '', reorder_level: '', cost: '', supplier_id: '', location: '', notes: '' })
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof draft, v: string) => setDraft((d) => ({ ...d, [k]: v }))
  const f = problem?.fields ?? {}

  async function submit(e: FormEvent) {
    e.preventDefault()
    setProblem(null)
    const quantity = Number(draft.quantity)
    const costCents = draft.cost.trim() ? shillingsToCents(draft.cost) : 0
    const errors: Record<string, string> = {}
    if (!draft.name.trim()) errors.name = 'What came in? e.g. Wooden hangers'
    if (!Number.isInteger(quantity) || quantity <= 0) errors.quantity = 'Enter how many, as a whole number, e.g. 200'
    if (costCents === null) errors.cost_cents = 'Enter what was paid in shillings, or leave it empty.'
    if (draft.reorder_level.trim() && (!Number.isInteger(Number(draft.reorder_level)) || Number(draft.reorder_level) < 0)) errors.reorder_level = 'Enter a whole number, e.g. 50'
    if (Object.keys(errors).length || costCents === null) {
      setProblem({ status: 422, message: 'Please fix the highlighted fields.', fields: errors })
      return
    }
    setBusy(true)
    try {
      const created = await api.receiveStockItem({
        name: draft.name.trim(),
        sku: draft.sku.trim() || null,
        unit: draft.unit,
        quantity,
        reorder_level: draft.reorder_level.trim() ? Number(draft.reorder_level) : null,
        cost_cents: costCents,
        supplier_id: draft.supplier_id ? Number(draft.supplier_id) : null,
        location: draft.location.trim() || null,
        notes: draft.notes.trim() || null,
      })
      refreshStock(qc)
      toast.success(`${created.name} added: ${created.quantity} ${created.unit}.`)
      onSaved(created)
    } catch (err) {
      setProblem(toProblem(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      onClose={onClose}
      title="New supply"
      description="Hangers, hooks, tape, lining: things the shop uses, counted in pieces, metres or kilos."
      footer={
        <Button type="submit" form="supply-form" busy={busy} block>
          Save
        </Button>
      }
    >
      <form id="supply-form" onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="What came in?" error={f.name} hint="e.g. Wooden hangers">
          {(a) => <Input {...a} value={draft.name} onChange={(e) => set('name', e.target.value)} />}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="How many?" error={f.quantity}>
            {(a) => <Input {...a} type="number" inputMode="numeric" min={1} step={1} value={draft.quantity} onChange={(e) => set('quantity', e.target.value)} placeholder="e.g. 200" />}
          </Field>
          <Field label="Counted in" error={f.unit}>
            {(a) => (
              <Select {...a} value={draft.unit} onChange={(e) => set('unit', e.target.value)}>
                {UNITS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <Field label="Total paid" error={f.cost_cents} hint="Optional. Only the owner and manager see this.">
          {(a) => <UnitInput {...a} unit="KES" unitFirst value={draft.cost} onChange={(e) => set('cost', e.target.value)} placeholder="e.g. 12,000" />}
        </Field>
        <Field label="Warn me when down to" error={f.reorder_level} hint="Optional, in the same unit">
          {(a) => <Input {...a} type="number" inputMode="numeric" min={0} step={1} value={draft.reorder_level} onChange={(e) => set('reorder_level', e.target.value)} placeholder="e.g. 50" />}
        </Field>
        <Field label="Where is it kept?" error={f.location} hint="Optional, e.g. Store">
          {(a) => (
            <>
              <Input {...a} value={draft.location} onChange={(e) => set('location', e.target.value)} list="supply-locations" placeholder="Main shop" />
              <datalist id="supply-locations">
                {lookups.data?.locations.map((l) => (
                  <option key={l} value={l} />
                ))}
              </datalist>
            </>
          )}
        </Field>
        <Field label="Supplier" error={f.supplier_id} hint="Optional">
          {(a) => (
            <Select {...a} value={draft.supplier_id} onChange={(e) => set('supplier_id', e.target.value)}>
              <option value="">Not recorded</option>
              {lookups.data?.suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {[s.name, s.building, s.stall].filter(Boolean).join(' · ')}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Shop code" error={f.sku} hint="Optional, e.g. HNG-01">
          {(a) => <Input {...a} value={draft.sku} onChange={(e) => set('sku', e.target.value)} autoCapitalize="characters" />}
        </Field>
        <Field label="Notes" error={f.notes} hint="Optional">
          {(a) => <Textarea {...a} rows={2} value={draft.notes} onChange={(e) => set('notes', e.target.value)} />}
        </Field>
        {problem && !Object.keys(f).length && <ErrorNotice problem={problem} />}
      </form>
    </Sheet>
  )
}
