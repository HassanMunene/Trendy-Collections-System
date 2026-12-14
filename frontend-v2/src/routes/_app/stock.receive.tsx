import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState, type FormEvent, type ReactNode } from 'react'
import { toProblem, type ApiProblem } from '../../api/client'
import { api } from '../../api/endpoints'
import type { Fabric, Roll } from '../../api/types'
import { Segmented, Swatch } from '../../components/Choice'
import { ButtonRow, ListSection } from '../../components/List'
import { Button, ErrorNotice, Field, Input, Loading, Notice, Select, Textarea, UnitInput } from '../../components/ui'
import { todayInNairobi } from '../../day-book/dates'
import { Screen } from '../../layout/Screen'
import { scrollToFirstError } from '../../lib/scrollToError'
import { useLookups } from '../../lib/useLookups'
import { formatKes, formatMetres, metresToCm, shillingsToCents } from '../../lib/units'
import { draftToFabricPayload, emptyFabricDraft, nestedErrors, type FabricDraft } from '../../stock/fabricDraft'
import { FabricFields } from '../../stock/FabricFields'
import { FabricPicker } from '../../stock/FabricPicker'
import { refreshStock } from '../../stock/invalidate'
import { fabricQuery } from '../../stock/queries'

export const Route = createFileRoute('/_app/stock/receive')({
  validateSearch: (s: Record<string, unknown>): { fabric?: number } => ({ fabric: Number(s.fabric) > 0 ? Number(s.fabric) : undefined }),
  component: ReceiveRoll,
})

const emptyRoll = () => ({ tag: '', stated: '', received: '', location: '', dye_lot: '', remnant_alert: '', notes: '', cost: '', invoice_ref: '', purchase_date: todayInNairobi(), included_services: '' })
type RollDraft = ReturnType<typeof emptyRoll>

/**
 * A roll arrives: which fabric it is (one we stock, or a new one), how long it really is
 * (measured here, not what the supplier said), and what it cost.
 */
function ReceiveRoll() {
  const { fabric: presetId } = Route.useSearch()
  const navigate = useNavigate()
  const lookups = useLookups()
  const preset = useQuery({ ...fabricQuery(presetId ?? 0), enabled: presetId !== undefined })
  const qc = useQueryClient()

  const [fabricMode, setFabricMode] = useState<'existing' | 'new'>('existing')
  const [chosen, setChosen] = useState<Fabric | null>(null)
  const [picking, setPicking] = useState(false)
  const [fabricDraft, setFabricDraft] = useState<FabricDraft>(emptyFabricDraft)
  const [supplierMode, setSupplierMode] = useState<'none' | 'existing' | 'new'>('none')
  const [supplierId, setSupplierId] = useState('')
  const [supplier, setSupplier] = useState({ name: '', phone: '', building: '', stall: '' })
  const [roll, setRoll] = useState<RollDraft>(emptyRoll)
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const [busy, setBusy] = useState(false)
  const [received, setReceived] = useState<Roll | null>(null)

  const fabric = chosen ?? preset.data ?? null
  const setR = (k: keyof RollDraft, v: string) => setRoll((r) => ({ ...r, [k]: v }))
  const statedCm = roll.stated.trim() ? metresToCm(roll.stated) : null
  const receivedCm = roll.received.trim() ? metresToCm(roll.received) : null
  const costCents = roll.cost.trim() ? shillingsToCents(roll.cost) : null
  const lengthDiff = statedCm !== null && receivedCm !== null ? receivedCm - statedCm : null
  const costPerMetre = costCents !== null && receivedCm ? Math.round((costCents * 100) / receivedCm) : null
  const f = problem?.fields ?? {}

  async function submit(e: FormEvent) {
    e.preventDefault()
    setProblem(null)
    const errors: Record<string, string> = {}
    const body: Record<string, unknown> = {
      tag: roll.tag.trim() || null,
      dye_lot: roll.dye_lot,
      location: roll.location,
      notes: roll.notes,
      invoice_ref: roll.invoice_ref,
      purchase_date: roll.purchase_date || null,
      included_services: roll.included_services,
    }
    if (fabricMode === 'existing') {
      if (!fabric) errors.fabric_id = 'Choose the fabric, or switch to "New fabric".'
      else body.fabric_id = fabric.id
    } else {
      const { payload, errors: fe } = draftToFabricPayload(fabricDraft)
      for (const [k, v] of Object.entries(fe)) errors[`fabric.${k}`] = v
      body.fabric = payload
    }
    if (receivedCm === null || receivedCm <= 0) errors.received_cm = 'Enter the length you measured, in metres, e.g. 50 or 48.5'
    body.received_cm = receivedCm
    if (roll.stated.trim() && statedCm === null) errors.stated_cm = 'Enter metres, e.g. 50'
    body.stated_cm = statedCm
    if (costCents === null) errors.cost_cents = 'Enter what was paid for this roll, in shillings (0 if unknown).'
    body.cost_cents = costCents
    const alertCm = roll.remnant_alert.trim() ? metresToCm(roll.remnant_alert) : null
    if (roll.remnant_alert.trim() && alertCm === null) errors.remnant_alert_cm = 'Enter metres, e.g. 3'
    body.remnant_alert_cm = alertCm
    if (supplierMode === 'existing') {
      if (!supplierId) errors.supplier_id = 'Choose the supplier.'
      body.supplier_id = Number(supplierId)
    } else if (supplierMode === 'new') {
      if (!supplier.name.trim()) errors['supplier.name'] = 'Enter the supplier or shop name.'
      body.supplier = { ...supplier, phone: supplier.phone.trim() || null }
    }
    if (Object.keys(errors).length) {
      setProblem({ status: 422, message: 'Please fix the highlighted fields.', fields: errors })
      scrollToFirstError('receive-roll-form')
      return
    }
    setBusy(true)
    try {
      const created = await api.receiveRoll(body)
      refreshStock(qc)
      void qc.invalidateQueries({ queryKey: ['lookups'] })
      setReceived(created)
    } catch (err) {
      setProblem(toProblem(err))
    } finally {
      setBusy(false)
    }
  }

  function another(sameFabric: boolean) {
    if (sameFabric && received?.fabric) {
      setFabricMode('existing')
      setChosen(received.fabric)
      if (received.supplier) {
        setSupplierMode('existing')
        setSupplierId(String(received.supplier.id))
      }
    } else {
      setChosen(null)
      setFabricDraft(emptyFabricDraft)
    }
    setRoll((r) => ({ ...emptyRoll(), location: r.location, purchase_date: r.purchase_date, invoice_ref: sameFabric ? r.invoice_ref : '' }))
    setReceived(null)
    setProblem(null)
    window.scrollTo(0, 0)
  }

  if (received) {
    return (
      <Screen title="Roll received" back="/stock">
        <section className="mb-5 rounded-3xl bg-white p-6 text-center">
          <p className="text-[14px] font-semibold text-ink-muted">Write this tag on the roll</p>
          <p className="mt-2 font-mono text-[52px] leading-none font-bold tracking-wider text-plum">{received.tag}</p>
          <p className="mt-4 font-semibold text-plum">{received.fabric?.display_name}</p>
          <p className="tabular text-ink-muted">{formatMetres(received.balance_cm)} in stock</p>
        </section>
        <div className="grid gap-2">
          <Button onClick={() => another(true)}>Receive another roll of this fabric</Button>
          <Button variant="secondary" onClick={() => another(false)}>
            Receive a different fabric
          </Button>
          <Button variant="ghost" onClick={() => navigate({ to: '/stock/rolls/$rollId', params: { rollId: String(received.id) }, replace: true })}>
            Open roll {received.tag}
          </Button>
        </div>
      </Screen>
    )
  }

  if (lookups.isLoading) {
    return (
      <Screen title="Receive a roll" back="/stock">
        <Loading />
      </Screen>
    )
  }

  return (
    <Screen
      title="Receive a roll"
      subtitle="Measure it yourself; note what the supplier said separately"
      back="/stock"
      bottom={
        <div className="flex items-center gap-3">
          <p className="tabular min-w-0 flex-1 text-[14px] text-ink-muted">
            {receivedCm ? (
              <>
                Adding <strong className="text-plum">{formatMetres(receivedCm)}</strong>
              </>
            ) : (
              'Enter the measured length'
            )}
          </p>
          <Button type="submit" form="receive-roll-form" busy={busy} className="shrink-0 px-6">
            Save roll
          </Button>
        </div>
      }
    >
      {lookups.error && <ErrorNotice problem={toProblem(lookups.error)} onRetry={() => lookups.refetch()} />}
      <form id="receive-roll-form" onSubmit={submit} noValidate className="grid gap-6">
        <Step n={1} title="Which fabric is it?">
          <Segmented
            label="Fabric"
            value={fabricMode}
            onChange={setFabricMode}
            options={[
              { key: 'existing', label: 'One we stock' },
              { key: 'new', label: 'New fabric' },
            ]}
          />
          {fabricMode === 'existing' ? (
            <div className="mt-3">
              <ListSection className="mb-0">
                <ButtonRow
                  onClick={() => setPicking(true)}
                  leading={<Swatch name={fabric?.colour?.name} />}
                  title={fabric ? fabric.display_name : 'Choose the fabric'}
                  subtitle={fabric ? [fabric.code, fabric.category?.name].filter(Boolean).join(' · ') : 'Search by code, colour or material'}
                />
              </ListSection>
              {f.fabric_id && <p className="mt-1.5 text-[13px] font-semibold text-danger">{f.fabric_id}</p>}
            </div>
          ) : (
            lookups.data && (
              <div className="mt-4">
                <FabricFields draft={fabricDraft} onChange={setFabricDraft} lookups={lookups.data} errors={nestedErrors(f, 'fabric.')} />
              </div>
            )
          )}
        </Step>

        <Step n={2} title="The roll">
          <div className="grid gap-4">
            <Field label="Length you measured" error={f.received_cm}>
              {(a) => <UnitInput {...a} unit="m" value={roll.received} onChange={(e) => setR('received', e.target.value)} placeholder="e.g. 48.5" />}
            </Field>
            <Field label="Length the supplier said" error={f.stated_cm} hint="Optional">
              {(a) => <UnitInput {...a} unit="m" value={roll.stated} onChange={(e) => setR('stated', e.target.value)} placeholder="e.g. 50" />}
            </Field>
            {lengthDiff !== null && lengthDiff !== 0 && (
              <Notice tone="warn">
                The roll is <strong>{formatMetres(Math.abs(lengthDiff))} {lengthDiff < 0 ? 'shorter' : 'longer'}</strong> than the supplier said. Stock uses the length you measured.
              </Notice>
            )}
            <Field label="Where is it kept?" error={f.location} hint="e.g. Main shop, Store, Workroom">
              {(a) => (
                <>
                  <Input {...a} value={roll.location} onChange={(e) => setR('location', e.target.value)} list="roll-locations" placeholder="Main shop" />
                  <datalist id="roll-locations">
                    {lookups.data?.locations.map((l) => (
                      <option key={l} value={l} />
                    ))}
                  </datalist>
                </>
              )}
            </Field>
            <Field label="Tag" error={f.tag} hint="Leave empty for an automatic tag (R00001…). Type one only if the roll is already labelled.">
              {(a) => <Input {...a} value={roll.tag} onChange={(e) => setR('tag', e.target.value)} autoCapitalize="characters" />}
            </Field>
            <Field label="Dye lot or batch" error={f.dye_lot} hint="Optional. Batches can differ slightly in shade.">
              {(a) => <Input {...a} value={roll.dye_lot} onChange={(e) => setR('dye_lot', e.target.value)} />}
            </Field>
            <Field label="Warn me when this roll drops to" error={f.remnant_alert_cm} hint="Optional">
              {(a) => <UnitInput {...a} unit="m" value={roll.remnant_alert} onChange={(e) => setR('remnant_alert', e.target.value)} />}
            </Field>
            <Field label="Notes" error={f.notes} hint="Optional, e.g. small flaw at 12 m">
              {(a) => <Textarea {...a} rows={2} value={roll.notes} onChange={(e) => setR('notes', e.target.value)} />}
            </Field>
          </div>
        </Step>

        <Step n={3} title="Purchase">
          <div className="grid gap-4">
            <Field label="Total paid for this roll" error={f.cost_cents} hint={costPerMetre !== null ? `That's ${formatKes(costPerMetre)} per measured metre.` : 'Only the owner and manager see this.'}>
              {(a) => <UnitInput {...a} unit="KES" unitFirst value={roll.cost} onChange={(e) => setR('cost', e.target.value)} placeholder="e.g. 20,000" />}
            </Field>
            <Field label="Bought on" error={f.purchase_date}>
              {(a) => <Input {...a} type="date" max={todayInNairobi()} value={roll.purchase_date} onChange={(e) => setR('purchase_date', e.target.value)} />}
            </Field>
            <Field label="Receipt number" error={f.invoice_ref} hint="Optional">
              {(a) => <Input {...a} value={roll.invoice_ref} onChange={(e) => setR('invoice_ref', e.target.value)} />}
            </Field>
            <Field label="Included in the price" error={f.included_services} hint="Optional, e.g. delivery">
              {(a) => <Input {...a} value={roll.included_services} onChange={(e) => setR('included_services', e.target.value)} />}
            </Field>
            <div>
              <p className="mb-2 text-[14px] font-semibold text-plum-700">Supplier</p>
              <Segmented
                label="Supplier"
                value={supplierMode}
                onChange={setSupplierMode}
                options={[
                  { key: 'none', label: 'Skip' },
                  ...(lookups.data?.suppliers.length ? [{ key: 'existing' as const, label: 'Known' }] : []),
                  { key: 'new', label: 'New' },
                ]}
              />
            </div>
            {supplierMode === 'existing' && (
              <Field label="Supplier" error={f.supplier_id}>
                {(a) => (
                  <Select {...a} value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                    <option value="">Choose…</option>
                    {lookups.data?.suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {[s.name, s.building, s.stall].filter(Boolean).join(' · ')}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            )}
            {supplierMode === 'new' && (
              <>
                <Field label="Supplier or shop name" error={f['supplier.name']}>
                  {(a) => <Input {...a} value={supplier.name} onChange={(e) => setSupplier((s) => ({ ...s, name: e.target.value }))} />}
                </Field>
                <Field label="Phone" error={f['supplier.phone']} hint="Optional">
                  {(a) => <Input {...a} type="tel" inputMode="tel" value={supplier.phone} onChange={(e) => setSupplier((s) => ({ ...s, phone: e.target.value }))} placeholder="0712 345 678" />}
                </Field>
                <Field label="Building" error={f['supplier.building']} hint="Optional, e.g. Garissa Lodge">
                  {(a) => <Input {...a} value={supplier.building} onChange={(e) => setSupplier((s) => ({ ...s, building: e.target.value }))} />}
                </Field>
                <Field label="Stall" error={f['supplier.stall']} hint="Optional">
                  {(a) => <Input {...a} value={supplier.stall} onChange={(e) => setSupplier((s) => ({ ...s, stall: e.target.value }))} />}
                </Field>
              </>
            )}
          </div>
        </Step>

        {problem && <ErrorNotice problem={problem} />}
      </form>

      {picking && (
        <FabricPicker
          onClose={() => setPicking(false)}
          onPick={(fab) => {
            setChosen(fab)
            setPicking(false)
          }}
        />
      )}
    </Screen>
  )
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-3 flex items-center gap-2.5">
        <span className="grid size-7 place-items-center rounded-full bg-rose text-[14px] font-bold text-white" aria-hidden>
          {n}
        </span>
        <span className="text-[17px] font-bold text-plum">{title}</span>
      </legend>
      {children}
    </fieldset>
  )
}
