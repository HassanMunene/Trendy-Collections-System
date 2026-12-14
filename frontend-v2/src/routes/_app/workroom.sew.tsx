import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toProblem, type ApiProblem } from '../../api/client'
import { api } from '../../api/endpoints'
import type { Roll, StockItem } from '../../api/types'
import { useCan, useCurrentUser } from '../../auth/useMe'
import { Stepper, Swatch } from '../../components/Choice'
import { ButtonRow, ListSection } from '../../components/List'
import { ProductPicker } from '../../components/ProductPicker'
import { RollPicker } from '../../components/RollPicker'
import { useToast } from '../../components/toast-context'
import { Button, ErrorNotice, Field, IconButton, Select, Textarea, UnitInput } from '../../components/ui'
import { Screen } from '../../layout/Screen'
import { scrollToFirstError } from '../../lib/scrollToError'
import { PRODUCTS_KEY } from '../../lib/useCatalogue'
import { formatMetres, metresToCm, quantityLabel } from '../../lib/units'

export const Route = createFileRoute('/_app/workroom/sew')({ component: RecordSewing })

/** A finished batch: what was made goes on the shelf, the fabric comes off its rolls, the tailor gets the credit. */
function RecordSewing() {
  const me = useCurrentUser()
  const canRecordForOthers = useCan('adjust_stock')
  const qc = useQueryClient()
  const toast = useToast()
  const navigate = useNavigate()
  const tailors = useQuery({ queryKey: ['tailors'], queryFn: api.tailors, enabled: canRecordForOthers })
  const [sewnBy, setSewnBy] = useState(String(me.id))
  const [outputs, setOutputs] = useState<{ product: StockItem; quantity: number }[]>([])
  const [inputs, setInputs] = useState<{ roll: Roll; metres: string }[]>([])
  const [note, setNote] = useState('')
  const [picking, setPicking] = useState<'product' | 'roll' | null>(null)
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const [busy, setBusy] = useState(false)
  const f = problem?.fields ?? {}
  const pieces = outputs.reduce((s, o) => s + o.quantity, 0)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setProblem(null)
    const errors: Record<string, string> = {}
    if (outputs.length === 0) errors.outputs = 'Add what was made.'
    const parsedInputs = inputs.map((i, n) => {
      const cm = metresToCm(i.metres)
      if (cm === null || cm <= 0) errors[`inputs.${n}.used_cm`] = 'Enter the metres used, e.g. 12.5'
      return { roll_id: i.roll.id, used_cm: cm ?? 0 }
    })
    if (Object.keys(errors).length) {
      setProblem({ status: 422, message: errors.outputs ?? 'Please fix the highlighted fields.', fields: errors })
      scrollToFirstError('sewing-form')
      return
    }
    setBusy(true)
    try {
      await api.recordSewing({
        sewn_by: Number(sewnBy) !== me.id ? Number(sewnBy) : undefined,
        note: note.trim(),
        inputs: parsedInputs,
        outputs: outputs.map((o) => ({ stock_item_id: o.product.id, quantity: o.quantity })),
      })
      for (const queryKey of [['sewing-batches'], PRODUCTS_KEY, ['stock-item'], ['rolls'], ['roll'], ['fabrics'], ['dashboard']]) void qc.invalidateQueries({ queryKey: [...queryKey] })
      toast.success(`${pieces} ${pieces === 1 ? 'piece' : 'pieces'} on the shelf. The rolls are updated.`)
      void navigate({ to: '/workroom', search: { tab: 'sewing' }, replace: true })
    } catch (err) {
      setProblem(toProblem(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen
      title="Record sewing"
      subtitle="Curtains, sheers and cases sewn for the shelf"
      back="/workroom"
      bottom={
        <div className="flex items-center gap-3">
          <p className="tabular min-w-0 flex-1 text-[14px] text-ink-muted">{pieces ? <><strong className="text-plum">{pieces}</strong> {pieces === 1 ? 'piece' : 'pieces'} made</> : 'Add what was made'}</p>
          <Button type="submit" form="sewing-form" busy={busy} className="shrink-0 px-6">
            Save
          </Button>
        </div>
      }
    >
      <form id="sewing-form" onSubmit={submit} noValidate>
        {canRecordForOthers && (
          <div className="mb-5">
            <Field label="Sewn by" error={f.sewn_by}>
              {(a) => (
                <Select {...a} value={sewnBy} onChange={(e) => setSewnBy(e.target.value)}>
                  <option value={me.id}>{me.name} (me)</option>
                  {tailors.data
                    ?.filter((t) => t.id !== me.id)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </Select>
              )}
            </Field>
          </div>
        )}

        <ListSection title="What was made">
          {outputs.map((o, n) => (
            <div key={o.product.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <Swatch name={o.product.colour?.name} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold text-plum">{o.product.name}</span>
                <span className="block text-[13px] text-ink-muted">{quantityLabel(o.product.quantity, o.product.unit)} on the shelf now</span>
              </span>
              <Stepper label={`${o.product.name}: how many`} value={o.quantity} min={1} onChange={(q) => setOutputs((os) => os.map((x, i) => (i === n ? { ...x, quantity: q } : x)))} />
              <IconButton label={`Remove ${o.product.name}`} onClick={() => setOutputs((os) => os.filter((_, i) => i !== n))}>
                <Trash2 className="size-5" />
              </IconButton>
            </div>
          ))}
          <ButtonRow onClick={() => setPicking('product')} title={<span className="text-rose-dark">+ Add a product</span>} chevron={false} />
        </ListSection>
        {f.outputs && <p className="-mt-3 mb-5 px-1 text-[13px] font-semibold text-danger">{f.outputs}</p>}

        <ListSection title="Fabric used">
          {inputs.length === 0 && <p className="px-4 py-3 text-[14px] text-ink-muted">Add the roll the fabric was cut from, so its length stays right.</p>}
          {inputs.map((i, n) => (
            <div key={i.roll.id} className="grid gap-2 px-4 py-3">
              <div className="flex items-start gap-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-plum">{i.roll.fabric?.display_name ?? i.roll.tag}</span>
                  <span className="block text-[13px] text-ink-muted">
                    Roll {i.roll.tag} · {formatMetres(i.roll.balance_cm)} left
                  </span>
                </span>
                <IconButton label={`Remove roll ${i.roll.tag}`} onClick={() => setInputs((is) => is.filter((_, k) => k !== n))}>
                  <Trash2 className="size-5" />
                </IconButton>
              </div>
              <Field label="Metres used" error={f[`inputs.${n}.used_cm`]}>
                {(a) => <UnitInput {...a} unit="m" value={i.metres} onChange={(e) => setInputs((is) => is.map((x, k) => (k === n ? { ...x, metres: e.target.value } : x)))} />}
              </Field>
            </div>
          ))}
          <ButtonRow onClick={() => setPicking('roll')} title={<span className="text-rose-dark">+ Add a roll</span>} chevron={false} />
        </ListSection>

        <Field label="Note" hint="Optional">
          {(a) => <Textarea {...a} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />}
        </Field>
        {problem && !f.outputs && !Object.keys(f).some((k) => k.startsWith('inputs.')) && (
          <div className="mt-4">
            <ErrorNotice problem={problem} />
          </div>
        )}
      </form>

      {picking === 'product' && (
        <ProductPicker
          title="What was made?"
          countedOnly
          exclude={outputs.map((o) => o.product.id)}
          onClose={() => setPicking(null)}
          onPick={(p) => {
            setOutputs((os) => [...os, { product: p, quantity: 1 }])
            setPicking(null)
          }}
        />
      )}
      {picking === 'roll' && (
        <RollPicker
          title="Which roll was used?"
          onClose={() => setPicking(null)}
          onPick={(roll) => {
            setInputs((is) => (is.some((i) => i.roll.id === roll.id) ? is : [...is, { roll, metres: '' }]))
            setPicking(null)
          }}
        />
      )}
    </Screen>
  )
}
