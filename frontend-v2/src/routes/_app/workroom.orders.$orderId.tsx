import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Phone } from 'lucide-react'
import { useState } from 'react'
import { toProblem, type ApiProblem } from '../../api/client'
import { api } from '../../api/endpoints'
import type { AccountPayment, Order } from '../../api/types'
import { useCan } from '../../auth/useMe'
import { ButtonRow, DetailRow, ListSection } from '../../components/List'
import { useToast } from '../../components/toast-context'
import { Button, ErrorNotice, Loading, Notice } from '../../components/ui'
import { VoidSheet } from '../../components/VoidSheet'
import { Screen } from '../../layout/Screen'
import { cx } from '../../lib/cx'
import { formatDate, formatDateTime, formatKes, formatMetres, formatPhone } from '../../lib/units'
import { CancelOrderSheet } from '../../workroom/CancelOrderSheet'
import { OrderPaymentSheet } from '../../workroom/OrderPaymentSheet'
import { ORDERS_KEY, orderDueLabel, refreshAfterOrder } from '../../workroom/orders'

export const Route = createFileRoute('/_app/workroom/orders/$orderId')({ component: OrderScreen })

const orderKey = (id: number) => [...ORDERS_KEY, 'one', id]

/** One made-to-measure job: what, how far along, what's paid, and the next step. */
function OrderScreen() {
  const id = Number(Route.useParams().orderId)
  const qc = useQueryClient()
  const order = useQuery({
    queryKey: orderKey(id),
    queryFn: () => api.order(id),
    placeholderData: () =>
      qc
        .getQueriesData<Order[]>({ queryKey: ORDERS_KEY })
        .flatMap(([, d]) => (Array.isArray(d) ? d : []))
        .find((o) => o.id === id),
  })
  if (!order.data) {
    return (
      <Screen title="Order" back="/workroom">
        {order.error ? <ErrorNotice problem={toProblem(order.error)} onRetry={() => order.refetch()} /> : <Loading />}
      </Screen>
    )
  }
  return <OrderDetail order={order.data} />
}

type Action = 'pay' | 'collect' | 'cancel' | { void: AccountPayment } | null

function OrderDetail({ order }: { order: Order }) {
  const qc = useQueryClient()
  const toast = useToast()
  const canTake = useCan('sell')
  const canSew = useCan('record_sewing')
  const canVoid = useCan('void_sales')
  const [action, setAction] = useState<Action>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<ApiProblem | null>(null)
  const active = ['taken', 'in_work', 'ready'].includes(order.status)

  const done = (o: Order, message: string) => {
    qc.setQueryData(orderKey(o.id), o)
    refreshAfterOrder(qc)
    setAction(null)
    toast.success(message)
  }

  async function move(to: 'start' | 'ready') {
    setBusy(true)
    setProblem(null)
    try {
      const o = to === 'start' ? await api.startOrder(order.id) : await api.readyOrder(order.id)
      done(o, to === 'start' ? `${o.number}: work started, fabric cut from the rolls.` : `${o.number} is ready. Call ${o.customer?.name}${o.customer?.phone ? ` on ${formatPhone(o.customer.phone)}` : ''}.`)
    } catch (err) {
      setProblem(toProblem(err))
    } finally {
      setBusy(false)
    }
  }

  // The one big button is always the next step; the rest sit beside it.
  const next =
    order.status === 'taken' && (canTake || canSew) ? (
      <Button busy={busy} onClick={() => move('start')}>
        Start work
      </Button>
    ) : order.status === 'in_work' && (canTake || canSew) ? (
      <Button busy={busy} onClick={() => move('ready')}>
        Mark ready
      </Button>
    ) : order.status === 'ready' && canTake ? (
      <Button onClick={() => setAction('collect')}>Collected</Button>
    ) : null

  const steps: [string, string | null][] = [
    ['Taken', order.created_at],
    ['Being made', order.started_at],
    ['Ready', order.ready_at],
    ['Collected', order.collected_at],
  ]

  return (
    <Screen
      title={order.customer?.name ?? order.number}
      subtitle={`${order.number} · ${order.status_label}`}
      back="/workroom"
      bottom={
        active && (next || (canTake && order.balance_cents > 0)) ? (
          <div className="flex gap-2 [&>*]:flex-1">
            {canTake && order.balance_cents > 0 && order.status !== 'ready' && (
              <Button variant="secondary" onClick={() => setAction('pay')}>
                Take payment
              </Button>
            )}
            {next}
          </div>
        ) : undefined
      }
    >
      {problem && (
        <div className="mb-4">
          <ErrorNotice problem={problem} />
        </div>
      )}

      <section className="mb-5 rounded-3xl bg-white p-5">
        <ol className="grid grid-cols-4 gap-1" aria-label="Progress">
          {steps.map(([label, at], i) => (
            <li key={label} className="grid justify-items-center gap-1.5 text-center">
              <span className={cx('h-1.5 w-full rounded-full', at ? 'bg-rose' : 'bg-blush-200', i === 0 && 'rounded-l-full')} aria-hidden />
              <span className={cx('text-[12px] leading-tight font-semibold', at ? 'text-plum' : 'text-ink-faint')}>{label}</span>
              {at && <span className="text-[11px] text-ink-muted">{formatDate(at)}</span>}
            </li>
          ))}
        </ol>
        <p className={cx('mt-4 text-center text-[14px] font-semibold', order.overdue ? 'text-danger' : 'text-ink-muted')}>{orderDueLabel(order)}</p>
      </section>

      {order.status === 'cancelled' && (
        <Notice tone="warn" className="mb-5">
          Cancelled by {order.cancelled_by?.name} on {formatDateTime(order.cancelled_at)}: {order.cancel_reason}
          {order.refund_cents > 0 && `. ${formatKes(order.refund_cents)} given back.`}
        </Notice>
      )}

      <ListSection title="What they ordered">
        {order.lines?.map((l) => (
          <div key={l.id} className="flex items-start justify-between gap-3 px-4 py-3">
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold text-plum">{l.description}</span>
              <span className="text-[13px] text-ink-muted">{l.kind === 'fabric' ? formatMetres(l.length_cm ?? 0) : l.kind === 'product' ? `${l.quantity} pcs` : 'Work'}</span>
            </span>
            <span className="tabular shrink-0 text-[15px] font-semibold">{formatKes(l.total_cents)}</span>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-3 px-4 py-3">
          <span className="text-[14px] text-ink-muted">Paid {formatKes(order.paid_cents)} of {formatKes(order.total_cents)}</span>
          <span className={cx('tabular text-[20px] font-bold', order.balance_cents > 0 ? 'text-warn' : 'text-success')}>{order.balance_cents > 0 ? `${formatKes(order.balance_cents)} due` : 'Paid'}</span>
        </div>
      </ListSection>

      {!!order.payments?.length && (
        <ListSection title="Payments">
          {order.payments.map((p) => (
            <ButtonRow
              key={p.id}
              disabled={!canVoid || p.voided || !active}
              onClick={() => setAction({ void: p })}
              title={<span className={cx(p.voided && 'text-ink-muted line-through')}>{formatDateTime(p.created_at)}</span>}
              subtitle={[p.method_label, p.mpesa_code, p.received_by?.name, p.voided && `voided: ${p.void_reason}`].filter(Boolean).join(' · ')}
              trailing={<span className={cx('tabular text-[15px] font-semibold', p.voided ? 'text-ink-muted line-through' : 'text-plum')}>{formatKes(p.amount_cents)}</span>}
              chevron={false}
            />
          ))}
        </ListSection>
      )}

      <ListSection>
        {order.customer?.phone && (
          <DetailRow label="Phone">
            <a href={`tel:${order.customer.phone}`} className="inline-flex items-center gap-1.5 text-rose-dark">
              <Phone className="size-4" aria-hidden />
              {formatPhone(order.customer.phone)}
            </a>
          </DetailRow>
        )}
        <DetailRow label="Taken by">{[order.created_by?.name, formatDateTime(order.created_at)].filter(Boolean).join(', ')}</DetailRow>
        {order.note && <DetailRow label="Measurements and notes">{order.note}</DetailRow>}
      </ListSection>

      {active && canVoid && (
        <div className="text-center">
          <Button variant="ghost" onClick={() => setAction('cancel')}>
            Cancel this order
          </Button>
        </div>
      )}

      {(action === 'pay' || action === 'collect') && (
        <OrderPaymentSheet order={order} collect={action === 'collect'} onClose={() => setAction(null)} onDone={(o) => done(o, action === 'collect' ? `${o.number} collected.` : `Payment recorded. Balance ${formatKes(o.balance_cents)}.`)} />
      )}
      {action === 'cancel' && <CancelOrderSheet order={order} onClose={() => setAction(null)} onDone={(o) => done(o, `${o.number} cancelled.`)} />}
      {action && typeof action === 'object' && (
        <VoidSheet
          title="Void this payment?"
          description={`${order.number} · ${formatKes(action.void.amount_cents)}`}
          explanation="It stops counting towards the order and the balance goes back up. It stays on record, crossed out, with your name and reason."
          onClose={() => setAction(null)}
          onVoid={async (reason) => {
            await api.voidAccountPayment(action.void.id, reason)
            done(await api.order(order.id), 'Payment voided.')
          }}
        />
      )}
    </Screen>
  )
}
