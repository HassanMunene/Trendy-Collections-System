import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { UserPlus } from 'lucide-react'
import { useState } from 'react'
import { toProblem } from '../../api/client'
import { api } from '../../api/endpoints'
import { Chip, ChipRow, Segmented } from '../../components/Choice'
import { CustomerFormSheet } from '../../components/CustomerPicker'
import { LinkRow, ListSection } from '../../components/List'
import { Initials } from '../../components/Initials'
import { SearchInput } from '../../components/SearchInput'
import { Button, EmptyState, ErrorNotice, IconButton, Loading, Notice, Pill } from '../../components/ui'
import { approvalSummary, APPROVALS_KEY, dueLabel } from '../../customers/approvals'
import { Screen } from '../../layout/Screen'
import { SplitView } from '../../layout/SplitView'
import { CUSTOMERS_KEY } from '../../lib/useCatalogue'
import { useDebounced } from '../../lib/useDebounced'
import { formatDate, formatKes, formatPhone } from '../../lib/units'

interface CustomersSearch {
  tab?: 'approvals'
  show?: 'owing' | 'settled'
}

export const Route = createFileRoute('/_app/customers')({
  validateSearch: (s: Record<string, unknown>): CustomersSearch => ({
    tab: s.tab === 'approvals' ? 'approvals' : undefined,
    show: s.show === 'owing' || s.show === 'settled' ? s.show : undefined,
  }),
  component: () => <SplitView list={<Customers />} />,
})

/** Regulars and the neighbouring shops: who owes the shop, and goods out with them on approval. */
function Customers() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const onApproval = search.tab === 'approvals'
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)

  return (
    <Screen
      title="Customers"
      actions={
        <IconButton label="New customer" onClick={() => setAdding(true)}>
          <UserPlus className="size-6" />
        </IconButton>
      }
      toolbar={
        <div className="grid gap-2.5">
          <Segmented
            label="What to show"
            value={onApproval ? 'approvals' : 'people'}
            onChange={(t) => void navigate({ search: t === 'approvals' ? { tab: 'approvals' } : {}, replace: true })}
            options={[
              { key: 'people', label: 'People' },
              { key: 'approvals', label: 'On approval' },
            ]}
          />
          {!onApproval && <SearchInput value={q} onChange={setQ} placeholder="Name, stall or phone" aria-label="Search customers" />}
        </div>
      }
      bottom={
        onApproval ? (
          <Button block onClick={() => navigate({ to: '/customers/send-out', search: (prev) => prev })}>
            Send goods out
          </Button>
        ) : undefined
      }
    >
      {onApproval ? <Approvals settled={search.show === 'settled'} /> : <People q={q} owing={search.show === 'owing'} onAdd={() => setAdding(true)} />}
      {adding && (
        <CustomerFormSheet
          onClose={() => setAdding(false)}
          onSaved={(c) => {
            setAdding(false)
            void navigate({ to: '/customers/$customerId', params: { customerId: String(c.id) }, search: (prev) => prev })
          }}
        />
      )}
    </Screen>
  )
}

function People({ q, owing, onAdd }: { q: string; owing: boolean; onAdd: () => void }) {
  const navigate = useNavigate({ from: Route.fullPath })
  const term = useDebounced(q.trim())
  const customers = useQuery({ queryKey: [...CUSTOMERS_KEY, { q: term, owing }], queryFn: () => api.customers({ q: term, owing }), placeholderData: keepPreviousData })
  const list = owing ? [...(customers.data ?? [])].sort((a, b) => b.owed_cents - a.owed_cents) : (customers.data ?? [])
  const totalOwed = list.reduce((s, c) => s + Math.max(0, c.owed_cents), 0)

  return (
    <>
      <div className="mb-4">
        <ChipRow>
          <Chip active={!owing} onClick={() => void navigate({ search: {}, replace: true })}>
            Everyone
          </Chip>
          <Chip active={owing} onClick={() => void navigate({ search: { show: 'owing' }, replace: true })}>
            Owe money
          </Chip>
        </ChipRow>
      </div>

      {owing && totalOwed > 0 && (
        <section className="mb-5 rounded-3xl bg-white p-5">
          <p className="text-[14px] font-semibold text-ink-muted">Owed to the shop</p>
          <p className="tabular mt-1 text-[32px] leading-tight font-bold text-plum">{formatKes(totalOwed)}</p>
          <p className="text-[13px] text-ink-muted">
            by {list.length} {list.length === 1 ? 'customer' : 'customers'}
          </p>
        </section>
      )}

      {customers.error && <ErrorNotice problem={toProblem(customers.error)} onRetry={() => customers.refetch()} />}
      {customers.isLoading && <Loading />}
      {customers.data?.length === 0 && (
        <EmptyState title={q || owing ? (owing && !q ? 'Nobody owes the shop' : 'No customer matches') : 'No customers yet'} action={!q && !owing ? <Button onClick={onAdd}>New customer</Button> : undefined}>
          {owing && !q ? 'Everything taken on “to pay” has been paid.' : 'Add regulars and neighbouring shops here, or straight from Sell. Walk-ins don’t need adding.'}
        </EmptyState>
      )}
      {list.length > 0 && (
        <ListSection>
          {list.map((c) => (
            <LinkRow
              key={c.id}
              to="/customers/$customerId"
              params={{ customerId: String(c.id) }}
              search={(prev) => prev}
              leading={<Initials name={c.name} />}
              title={c.name}
              subtitle={[c.stall, formatPhone(c.phone)].filter(Boolean).join(' · ') || (c.last_sale_at ? `Last bought ${formatDate(c.last_sale_at)}` : 'No sales yet')}
              trailing={
                c.owed_cents > 0 ? (
                  <span className="tabular text-[15px] font-bold text-warn">{formatKes(c.owed_cents)}</span>
                ) : c.owed_cents < 0 ? (
                  <Pill tone="success">In credit</Pill>
                ) : undefined
              }
              chevron={false}
            />
          ))}
        </ListSection>
      )}
    </>
  )
}

function Approvals({ settled }: { settled: boolean }) {
  const navigate = useNavigate({ from: Route.fullPath })
  const status = settled ? 'closed' : 'open'
  const approvals = useQuery({ queryKey: [...APPROVALS_KEY, status], queryFn: () => api.approvals(status) })
  const list = approvals.data ?? []
  const overdue = list.filter((a) => a.overdue).length
  const valueOut = list.reduce((s, a) => s + a.value_out_cents, 0)

  return (
    <>
      <div className="mb-4">
        <ChipRow>
          <Chip active={!settled} onClick={() => void navigate({ search: { tab: 'approvals' }, replace: true })}>
            Out now
          </Chip>
          <Chip active={settled} onClick={() => void navigate({ search: { tab: 'approvals', show: 'settled' }, replace: true })}>
            Settled
          </Chip>
        </ChipRow>
      </div>

      {!settled && list.length > 0 && (
        <section className="mb-5 rounded-3xl bg-white p-5">
          <p className="text-[14px] font-semibold text-ink-muted">Out with other shops</p>
          <p className="tabular mt-1 text-[32px] leading-tight font-bold text-plum">{formatKes(valueOut)}</p>
          <p className="text-[13px] text-ink-muted">
            {list.reduce((s, a) => s + a.pieces_out, 0)} pieces with {list.length} {list.length === 1 ? 'shop' : 'shops'}
          </p>
        </section>
      )}
      {!settled && overdue > 0 && (
        <Notice tone="warn" className="mb-5">
          {overdue} {overdue === 1 ? 'shop has' : 'shops have'} kept goods for more than a week. Ask them to return them or pay.
        </Notice>
      )}

      {approvals.error && <ErrorNotice problem={toProblem(approvals.error)} onRetry={() => approvals.refetch()} />}
      {approvals.isLoading && <Loading />}
      {approvals.data?.length === 0 && (
        <EmptyState title={settled ? 'Nothing settled yet' : 'Nothing out on approval'}>
          When a shop like BS 60 takes cases or curtains to try selling, record it here so you know what is out and for how long. They have one week.
        </EmptyState>
      )}
      {list.length > 0 && (
        <ListSection>
          {list.map((a) => (
            <LinkRow
              key={a.id}
              to="/customers/approvals/$approvalId"
              params={{ approvalId: String(a.id) }}
              search={(prev) => prev}
              leading={<Initials name={a.customer?.name ?? '?'} />}
              title={a.customer?.name ?? a.number}
              subtitle={approvalSummary(a)}
              trailing={
                <span className="flex flex-col items-end gap-1">
                  {a.status === 'open' && <span className="tabular text-[14px] font-semibold text-plum">{formatKes(a.value_out_cents)}</span>}
                  <Pill tone={a.status === 'closed' ? 'muted' : a.overdue ? 'danger' : 'default'}>{dueLabel(a)}</Pill>
                </span>
              }
              chevron={false}
            />
          ))}
        </ListSection>
      )}
    </>
  )
}
