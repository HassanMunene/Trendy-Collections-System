import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { toProblem } from '../../api/client'
import { api } from '../../api/endpoints'
import type { Approval } from '../../api/types'
import { DetailRow, LinkRow, ListSection } from '../../components/List'
import { Button, ErrorNotice, Loading, Notice, Pill } from '../../components/ui'
import { APPROVALS_KEY, dueLabel } from '../../customers/approvals'
import { SettleSheet } from '../../customers/SettleSheet'
import { Screen } from '../../layout/Screen'
import { cx } from '../../lib/cx'
import { formatDate, formatDateTime, formatKes } from '../../lib/units'

export const Route = createFileRoute('/_app/customers/approvals/$approvalId')({ component: ApprovalScreen })

/** Goods out with one shop: what went, what came back, what sold, what's still out. */
function ApprovalScreen() {
  const id = Number(Route.useParams().approvalId)
  const qc = useQueryClient()
  const approval = useQuery({
    queryKey: [...APPROVALS_KEY, 'one', id],
    queryFn: () => api.approval(id),
    placeholderData: () =>
      qc
        .getQueriesData<Approval[]>({ queryKey: APPROVALS_KEY })
        .flatMap(([, d]) => (Array.isArray(d) ? d : []))
        .find((a) => a.id === id),
  })
  if (!approval.data) {
    return (
      <Screen title="On approval" back="/customers">
        {approval.error ? <ErrorNotice problem={toProblem(approval.error)} onRetry={() => approval.refetch()} /> : <Loading />}
      </Screen>
    )
  }
  return <ApprovalDetail approval={approval.data} />
}

function ApprovalDetail({ approval: a }: { approval: Approval }) {
  const qc = useQueryClient()
  const [settling, setSettling] = useState(false)
  const open = a.status === 'open'

  return (
    <Screen
      title={a.customer?.name ?? a.number}
      subtitle={`${a.number}${a.customer?.stall ? ` · ${a.customer.stall}` : ''}`}
      back="/customers"
      bottom={
        open ? (
          <Button block onClick={() => setSettling(true)}>
            Goods came back or were sold
          </Button>
        ) : undefined
      }
    >
      <section className={cx('mb-5 rounded-3xl p-5', a.overdue ? 'bg-danger-soft' : 'bg-white')}>
        <p className="text-[14px] font-semibold text-ink-muted">{open ? 'Still out with them' : 'Settled'}</p>
        <p className="tabular mt-1 text-[32px] leading-tight font-bold text-plum">{open ? formatKes(a.value_out_cents) : formatDate(a.closed_at)}</p>
        {open && (
          <p className="text-[13px] text-ink-muted">
            {a.pieces_out} {a.pieces_out === 1 ? 'piece' : 'pieces'} · {dueLabel(a)} ({formatDate(a.due_on)})
          </p>
        )}
      </section>

      {a.overdue && (
        <Notice tone="warn" className="mb-5">
          More than a week has passed. Ask {a.customer?.name} to return what did not sell or pay for it.
        </Notice>
      )}

      <ListSection title="Goods">
        {a.lines?.map((l) => (
          <div key={l.id} className="px-4 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 text-[15px] font-semibold text-plum">{l.name}</span>
              {l.outstanding > 0 ? <Pill>{l.outstanding} still out</Pill> : <Pill tone="muted">Done</Pill>}
            </div>
            <p className="tabular mt-1 text-[13px] text-ink-muted">
              {l.quantity_out} went · {l.quantity_returned} came back · {l.quantity_sold} sold
              {l.unit_price_cents !== null && ` · ${formatKes(l.unit_price_cents)} each`}
            </p>
          </div>
        ))}
      </ListSection>

      {!!a.sales?.length && (
        <ListSection title="Sales from it">
          {a.sales.map((s) => (
            <LinkRow
              key={s.id}
              to="/day-book/sales/$saleId"
              params={{ saleId: String(s.id) }}
              search={{}}
              title={s.number}
              trailing={<span className={cx('tabular text-[15px] font-semibold', s.status === 'voided' ? 'text-ink-muted line-through' : 'text-plum')}>{formatKes(s.total_cents)}</span>}
            />
          ))}
        </ListSection>
      )}

      <ListSection>
        <DetailRow label="Sent out by">{[a.created_by?.name, formatDateTime(a.created_at)].filter(Boolean).join(', ')}</DetailRow>
        {a.note && <DetailRow label="Note">{a.note}</DetailRow>}
      </ListSection>

      {settling && (
        <SettleSheet
          approval={a}
          onClose={() => setSettling(false)}
          onSettled={(next) => {
            qc.setQueryData([...APPROVALS_KEY, 'one', a.id], next)
            setSettling(false)
          }}
        />
      )}
    </Screen>
  )
}
