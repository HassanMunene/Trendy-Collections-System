import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Phone, Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toProblem, type ApiProblem } from '../../../api/client'
import { api } from '../../../api/endpoints'
import type { Supplier } from '../../../api/types'
import { Initials } from '../../../components/Initials'
import { ButtonRow, ListSection } from '../../../components/List'
import { SearchInput } from '../../../components/SearchInput'
import { useToast } from '../../../components/toast-context'
import { Button, EmptyState, ErrorNotice, Field, IconButton, Input, Loading, Textarea } from '../../../components/ui'
import { Screen } from '../../../layout/Screen'
import { Sheet } from '../../../layout/Sheet'
import { LOOKUPS_KEY } from '../../../lib/useLookups'
import { formatPhone } from '../../../lib/units'

export const Route = createFileRoute('/_app/settings/suppliers')({ component: Suppliers })

/** Where fabric and goods come from, with a phone number to reach them. */
function Suppliers() {
  const suppliers = useQuery({ queryKey: ['suppliers'], queryFn: api.suppliers })
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Supplier | 'new' | null>(null)
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = (suppliers.data ?? []).filter((s) => words.every((w) => `${s.name} ${s.building} ${s.stall} ${s.phone ?? ''}`.toLowerCase().includes(w)))

  return (
    <Screen
      title="Suppliers"
      back="/more"
      actions={
        <IconButton label="New supplier" onClick={() => setEditing('new')}>
          <Plus className="size-6" />
        </IconButton>
      }
      toolbar={<SearchInput value={q} onChange={setQ} placeholder="Name, building or phone" aria-label="Search suppliers" />}
    >
      {suppliers.error && <ErrorNotice problem={toProblem(suppliers.error)} onRetry={() => suppliers.refetch()} />}
      {suppliers.isLoading && <Loading />}
      {suppliers.data && shown.length === 0 && (
        <EmptyState title={suppliers.data.length ? 'No supplier matches' : 'No suppliers yet'} action={suppliers.data.length ? undefined : <Button onClick={() => setEditing('new')}>New supplier</Button>}>
          {suppliers.data.length ? 'Try another word.' : 'Suppliers are also added when you receive a roll.'}
        </EmptyState>
      )}
      {shown.length > 0 && (
        <ListSection>
          {shown.map((s) => (
            <ButtonRow
              key={s.id}
              onClick={() => setEditing(s)}
              leading={<Initials name={s.name} />}
              title={s.name}
              subtitle={[s.building, s.stall, formatPhone(s.phone)].filter(Boolean).join(' · ') || undefined}
            />
          ))}
        </ListSection>
      )}
      {editing && <SupplierSheet key={editing === 'new' ? 'new' : editing.id} existing={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </Screen>
  )
}

function SupplierSheet({ existing, onClose }: { existing: Supplier | null; onClose: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [draft, setDraft] = useState({ name: existing?.name ?? '', phone: formatPhone(existing?.phone) ?? '', building: existing?.building ?? '', stall: existing?.stall ?? '', notes: existing?.notes ?? '' })
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const set = (k: keyof typeof draft, v: string) => setDraft((d) => ({ ...d, [k]: v }))
  const f = problem?.fields ?? {}

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setProblem(null)
    try {
      const body = { name: draft.name.trim(), phone: draft.phone.trim(), building: draft.building.trim(), stall: draft.stall.trim(), notes: draft.notes.trim() }
      if (existing) await api.updateSupplier(existing.id, body)
      else await api.createSupplier(body)
      await qc.invalidateQueries({ queryKey: ['suppliers'] })
      void qc.invalidateQueries({ queryKey: LOOKUPS_KEY })
      toast.success(existing ? 'Supplier saved.' : `${body.name} added.`)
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
      title={existing ? existing.name : 'New supplier'}
      footer={
        <Button type="submit" form="supplier-form" busy={busy} block>
          Save supplier
        </Button>
      }
    >
      <form id="supplier-form" onSubmit={submit} className="grid gap-4" noValidate>
        {existing?.phone && (
          <a href={`tel:${existing.phone}`} className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-white text-[15px] font-semibold text-rose-dark active:bg-blush-200">
            <Phone className="size-5" aria-hidden />
            Call {formatPhone(existing.phone)}
          </a>
        )}
        <Field label="Supplier or shop name" error={f.name}>
          {(a) => <Input {...a} value={draft.name} onChange={(e) => set('name', e.target.value)} />}
        </Field>
        <Field label="Phone number" error={f.phone} hint="So you can reach them about an order.">
          {(a) => <Input {...a} type="tel" inputMode="tel" value={draft.phone} onChange={(e) => set('phone', e.target.value)} placeholder="0712 345 678" />}
        </Field>
        <Field label="Building or plaza" error={f.building} hint="Optional">
          {(a) => <Input {...a} value={draft.building} onChange={(e) => set('building', e.target.value)} />}
        </Field>
        <Field label="Stall or shop number" error={f.stall} hint="Optional">
          {(a) => <Input {...a} value={draft.stall} onChange={(e) => set('stall', e.target.value)} />}
        </Field>
        <Field label="Notes" error={f.notes} hint="Optional: delivery days, who to ask for, quality to watch.">
          {(a) => <Textarea {...a} rows={3} maxLength={500} value={draft.notes} onChange={(e) => set('notes', e.target.value)} />}
        </Field>
        {problem && Object.keys(f).length === 0 && <ErrorNotice problem={problem} />}
      </form>
    </Sheet>
  )
}
