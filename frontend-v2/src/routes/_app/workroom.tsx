import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { toProblem } from '../../api/client'
import { api } from '../../api/endpoints'
import type { SewingBatch } from '../../api/types'
import { useCan } from '../../auth/useMe'
import { Chip, ChipRow, Segmented } from '../../components/Choice'
import { LinkRow, ListSection } from '../../components/List'
import { SearchInput } from '../../components/SearchInput'
import { Button, EmptyState, ErrorNotice, Loading, Pill } from '../../components/ui'
import { Screen } from '../../layout/Screen'
import { SplitView } from '../../layout/SplitView'
import { cx } from '../../lib/cx'
import { useDebounced } from '../../lib/useDebounced'
import { formatDateTime, formatKes, formatMetres, quantityLabel } from '../../lib/units'
import { ORDERS_KEY, orderDueLabel, orderSummary, STATUS_TONE } from '../../workroom/orders'

type Show = 'ready' | 'done'
interface WorkroomSearch {
  tab?: 'sewing'
  show?: Show
}

export const Route = createFileRoute('/_app/workroom')({
  validateSearch: (s: Record<string, unknown>): WorkroomSearch => ({
    tab: s.tab === 'sewing' ? 'sewing' : undefined,
    show: s.show === 'ready' || s.show === 'done' ? s.show : undefined,
  }),
  component: () => <SplitView list={<Workroom />} />,
})

/** Custom orders (made to measure for one customer) and sewing for the shelf. */
function Workroom() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const sewing = search.tab === 'sewing'
  const canTake = useCan('sell')
  const canSew = useCan('record_sewing')
  const [q, setQ] = useState('')

  const bottom = sewing ? (canSew ? <Button block onClick={() => navigate({ to: '/workroom/sew', search: (prev) => prev })}>Record sewing</Button> : undefined) : canTake ? <Button block onClick={() => navigate({ to: '/workroom/new-order', search: (prev) => prev })}>New order</Button> : undefined

  return (
    <Screen
      title="Workroom"
      toolbar={
        <div className="grid gap-2.5">
          <Segmented
            label="What to show"
            value={sewing ? 'sewing' : 'orders'}
            onChange={(t) => void navigate({ search: t === 'sewing' ? { tab: 'sewing' } : {}, replace: true })}
            options={[
              { key: 'orders', label: 'Orders' },
              { key: 'sewing', label: 'Sewing for the shelf' },
            ]}
          />
          {!sewing && <SearchInput value={q} onChange={setQ} placeholder="Customer or order number" aria-label="Search orders" />}
        </div>
      }
      bottom={bottom}
    >
      {sewing ? <Sewing /> : <Orders q={q} show={search.show} />}
    </Screen>
  )
}

function Orders({ q, show }: { q: string; show?: Show }) {
  const navigate = useNavigate({ from: Route.fullPath })
  const status = show ?? 'active'
  const term = useDebounced(q.trim())
  const orders = useQuery({ queryKey: [...ORDERS_KEY, status, term], queryFn: () => api.orders({ status, q: term }), placeholderData: keepPreviousData })
  const list = orders.data ?? []
  const late = list.filter((o) => o.overdue).length
  const setShow = (s?: Show) => void navigate({ search: s ? { show: s } : {}, replace: true })

  return (
    <>
      <div className="mb-4">
        <ChipRow>
          <Chip active={!show} onClick={() => setShow()}>
            Being made
          </Chip>
          <Chip active={show === 'ready'} onClick={() => setShow('ready')}>
            Ready to collect
          </Chip>
          <Chip active={show === 'done'} onClick={() => setShow('done')}>
            Done
          </Chip>
        </ChipRow>
      </div>
      {!show && late > 0 && (
        <p className="mb-3 px-1 text-[14px] font-semibold text-danger">
          {late} {late === 1 ? 'order is' : 'orders are'} late.
        </p>
      )}

      {orders.error && <ErrorNotice problem={toProblem(orders.error)} onRetry={() => orders.refetch()} />}
      {orders.isLoading && <Loading />}
      {orders.data?.length === 0 && (
        <EmptyState title={q ? 'No order matches' : show === 'ready' ? 'Nothing waiting for collection' : show === 'done' ? 'No finished orders yet' : 'No orders being made'}>
          {!q && !show ? 'Record made-to-measure jobs here with their deposit, so nobody has to remember the balance.' : undefined}
        </EmptyState>
      )}
      {list.length > 0 && (
        <ListSection>
          {list.map((o) => (
            <LinkRow
              key={o.id}
              to="/workroom/orders/$orderId"
              params={{ orderId: String(o.id) }}
              search={(prev) => prev}
              title={o.customer?.name ?? o.number}
              subtitle={orderSummary(o) || o.number}
              trailing={
                <span className="flex flex-col items-end gap-1">
                  {o.balance_cents > 0 ? <span className="tabular text-[14px] font-semibold text-warn">{formatKes(o.balance_cents)} due</span> : <span className="tabular text-[14px] text-ink-muted">{formatKes(o.total_cents)}</span>}
                  {o.overdue ? <Pill tone="danger">{orderDueLabel(o)}</Pill> : <Pill tone={STATUS_TONE[o.status]}>{o.status === 'taken' || o.status === 'in_work' ? orderDueLabel(o) : o.status_label}</Pill>}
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

function Sewing() {
  const batches = useQuery({ queryKey: ['sewing-batches'], queryFn: () => api.sewingBatches() })
  const [weekAgo] = useState(() => Date.now() - 7 * 24 * 3600 * 1000)
  const weekly = new Map<string, { pieces: number; cm: number }>()
  for (const b of batches.data ?? []) {
    if (!b.created_at || new Date(b.created_at).getTime() < weekAgo) continue
    const key = b.sewn_by?.name ?? 'Unknown'
    const row = weekly.get(key) ?? { pieces: 0, cm: 0 }
    row.pieces += (b.outputs ?? []).reduce((s, o) => s + o.quantity, 0)
    row.cm += (b.inputs ?? []).reduce((s, i) => s + i.used_cm, 0)
    weekly.set(key, row)
  }

  return (
    <>
      {weekly.size > 0 && (
        <ListSection title="Last 7 days">
          {[...weekly.entries()].map(([name, row]) => (
            <div key={name} className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="text-[15px] font-semibold text-plum">{name}</span>
              <span className="tabular text-right">
                <span className="block text-[15px] font-bold text-plum">{row.pieces} made</span>
                <span className="block text-[12px] text-ink-muted">{formatMetres(row.cm)} fabric</span>
              </span>
            </div>
          ))}
        </ListSection>
      )}
      {batches.error && <ErrorNotice problem={toProblem(batches.error)} onRetry={() => batches.refetch()} />}
      {batches.isLoading && <Loading />}
      {batches.data?.length === 0 && (
        <EmptyState title="No sewing recorded yet">When a batch of curtains or cases is finished, record it here so the shelf count and the roll balance stay right.</EmptyState>
      )}
      {!!batches.data?.length && (
        <ListSection title="Batches">
          {batches.data.map((b) => (
            <BatchRow key={b.id} batch={b} />
          ))}
        </ListSection>
      )}
    </>
  )
}

function BatchRow({ batch: b }: { batch: SewingBatch }) {
  return (
    <div className="px-4 py-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[15px] font-semibold text-plum">{b.sewn_by?.name}</span>
        <span className="text-[12px] text-ink-muted">{formatDateTime(b.created_at)}</span>
      </div>
      {b.outputs?.map((o) => (
        <p key={o.stock_item_id} className="mt-0.5 flex justify-between gap-2 text-[14px]">
          <span className="min-w-0 truncate">{o.name}</span>
          <span className="tabular shrink-0 font-semibold text-success">+{quantityLabel(o.quantity, o.unit)}</span>
        </p>
      ))}
      {!!b.inputs?.length && <p className="mt-1 text-[12px] text-ink-muted">Fabric: {b.inputs.map((i) => `${formatMetres(i.used_cm)} of ${i.fabric} (${i.roll_tag})`).join('; ')}</p>}
      {b.note && <p className={cx('mt-1 text-[12px] text-ink-muted')}>“{b.note}”</p>}
      {b.recorded_by && b.sewn_by && b.recorded_by.id !== b.sewn_by.id && <p className="mt-1 text-[12px] text-ink-muted">Recorded by {b.recorded_by.name}</p>}
    </div>
  )
}
