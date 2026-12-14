import { useQuery, useQueryClient } from '@tanstack/react-query'
import { UserPlus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toProblem, type ApiProblem } from '../api/client'
import { api } from '../api/endpoints'
import type { Customer } from '../api/types'
import { Sheet } from '../layout/Sheet'
import { CUSTOMERS_KEY } from '../lib/useCatalogue'
import { useDebounced } from '../lib/useDebounced'
import { formatKes, formatPhone } from '../lib/units'
import { Avatar } from './Avatar'
import { ButtonRow, ListSection, RowIcon } from './List'
import { SearchInput } from './SearchInput'
import { Button, ErrorNotice, Field, Input, Loading, Pill, Textarea } from './ui'

/** Choose a regular or a neighbouring shop, or add one in a few taps. */
export function CustomerPicker({ onPick, onClose }: { onPick: (c: Customer) => void; onClose: () => void }) {
  const [search, setSearch] = useState('')
  const q = useDebounced(search.trim())
  const [adding, setAdding] = useState(false)
  const customers = useQuery({ queryKey: [...CUSTOMERS_KEY, { q }], queryFn: () => api.customers({ q }) })

  if (adding) return <CustomerFormSheet initialName={search.trim()} onClose={() => setAdding(false)} onSaved={onPick} />

  return (
    <Sheet onClose={onClose} title="Choose customer" description="Regulars and shops in the building. Walk-ins don't need one.">
      <div className="sticky top-0 z-10 -mx-5 bg-blush-100 px-5 pb-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Name, stall or phone" aria-label="Search customers" />
      </div>
      <ListSection>
        <ButtonRow
          onClick={() => setAdding(true)}
          leading={
            <RowIcon tone="rose">
              <UserPlus className="size-5" />
            </RowIcon>
          }
          title={search.trim() ? `Add "${search.trim()}"` : 'New customer'}
          chevron={false}
        />
      </ListSection>
      {customers.error && <ErrorNotice problem={toProblem(customers.error)} onRetry={() => customers.refetch()} />}
      {customers.isLoading && <Loading />}
      {customers.data?.length === 0 && <p className="py-6 text-center text-[14px] text-ink-muted">No customer matches.</p>}
      {!!customers.data?.length && (
        <ListSection>
          {customers.data.map((c) => (
            <ButtonRow
              key={c.id}
              onClick={() => onPick(c)}
              leading={<Avatar name={c.name} size={44} />}
              title={c.name}
              subtitle={[c.stall, formatPhone(c.phone)].filter(Boolean).join(' · ') || undefined}
              trailing={c.owed_cents > 0 ? <Pill tone="warn">Owes {formatKes(c.owed_cents)}</Pill> : undefined}
              chevron={false}
            />
          ))}
        </ListSection>
      )}
    </Sheet>
  )
}

/** Add or edit a customer. */
export function CustomerFormSheet({ customer, initialName = '', onClose, onSaved }: { customer?: Customer; initialName?: string; onClose: () => void; onSaved: (c: Customer) => void }) {
  const qc = useQueryClient()
  const [draft, setDraft] = useState({
    name: customer?.name ?? initialName,
    stall: customer?.stall ?? '',
    phone: formatPhone(customer?.phone),
    notes: customer?.notes ?? '',
  })
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof draft, v: string) => setDraft((d) => ({ ...d, [k]: v }))
  const f = problem?.fields ?? {}

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!draft.name.trim()) {
      setProblem({ status: 422, message: 'Please fix the highlighted fields.', fields: { name: 'Enter a name, e.g. Lily Collection' } })
      return
    }
    setBusy(true)
    setProblem(null)
    try {
      const body = { name: draft.name.trim(), stall: draft.stall.trim(), phone: draft.phone.trim(), notes: draft.notes.trim() }
      const saved = customer ? await api.updateCustomer(customer.id, body) : await api.createCustomer(body)
      void qc.invalidateQueries({ queryKey: CUSTOMERS_KEY })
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
      title={customer ? 'Edit customer' : 'New customer'}
      footer={
        <Button type="submit" form="customer-form" busy={busy} block>
          Save customer
        </Button>
      }
    >
      <form id="customer-form" onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="Name" error={f.name} hint="A person or a shop, e.g. Lily Collection">
          {(a) => <Input {...a} value={draft.name} onChange={(e) => set('name', e.target.value)} autoCapitalize="words" />}
        </Field>
        <Field label="Stall or location" error={f.stall} hint="Optional, e.g. BS 60, 3rd floor">
          {(a) => <Input {...a} value={draft.stall} onChange={(e) => set('stall', e.target.value)} />}
        </Field>
        <Field label="Phone" error={f.phone} hint="Optional">
          {(a) => <Input {...a} type="tel" inputMode="tel" value={draft.phone} onChange={(e) => set('phone', e.target.value)} placeholder="0712 345 678" />}
        </Field>
        <Field label="Notes" error={f.notes} hint="Optional">
          {(a) => <Textarea {...a} rows={2} value={draft.notes} onChange={(e) => set('notes', e.target.value)} />}
        </Field>
        {problem && !f.name && <ErrorNotice problem={problem} />}
      </form>
    </Sheet>
  )
}
