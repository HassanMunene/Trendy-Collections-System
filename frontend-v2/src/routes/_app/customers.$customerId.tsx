import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { toProblem } from '../../api/client'
import { api } from '../../api/endpoints'
import type { AccountPayment, Customer } from '../../api/types'
import { useCan } from '../../auth/useMe'
import { CustomerFormSheet } from '../../components/CustomerPicker'
import { ButtonRow, DetailRow, LinkRow, ListSection } from '../../components/List'
import { useToast } from '../../components/toast-context'
import { Button, ErrorNotice, Loading, Pill } from '../../components/ui'
import { VoidSheet } from '../../components/VoidSheet'
import { nairobiDate } from '../../day-book/dates'
import { AccountPaymentSheet } from '../../customers/AccountPaymentSheet'
import { Screen } from '../../layout/Screen'
import { cx } from '../../lib/cx'
import { CUSTOMERS_KEY } from '../../lib/useCatalogue'
import { formatDateTime, formatKes, formatPhone } from '../../lib/units'

export const Route = createFileRoute('/_app/customers/$customerId')({ component: CustomerScreen })

/** One customer: what they owe, what they paid, and what they bought. */
function CustomerScreen() {
  const id = Number(Route.useParams().customerId)
  const qc = useQueryClient()
  const detail = useQuery({
    queryKey: [...CUSTOMERS_KEY, id],
    queryFn: () => api.customerDetail(id),
  })
  // The list already knows the name and balance; show them while the rest loads.
  const fromList = qc
    .getQueriesData<Customer[]>({ queryKey: CUSTOMERS_KEY })
    .flatMap(([, data]) => (Array.isArray(data) ? data : []))
    .find((c) => c.id === id)
  const customer = detail.data?.data ?? fromList

  if (!customer) {
    return (
      <Screen title="Customer" back="/customers">
        {detail.error ? <ErrorNotice problem={toProblem(detail.error)} onRetry={() => detail.refetch()} /> : <Loading />}
      </Screen>
    )
  }
  return <CustomerDetail customer={customer} detail={detail.data} loading={detail.isLoading} />
}

function CustomerDetail({ customer: c, detail, loading }: { customer: Customer; detail?: Awaited<ReturnType<typeof api.customerDetail>>; loading: boolean }) {
  const canVoid = useCan('void_sales')
  const qc = useQueryClient()
  const toast = useToast()
  const [sheet, setSheet] = useState<'edit' | 'pay' | null>(null)
  const [voiding, setVoiding] = useState<AccountPayment | null>(null)
  const owes = c.owed_cents > 0

  return (
    <Screen
      title={c.name}
      subtitle={c.stall || undefined}
      back="/customers"
      bottom={
        <div className="flex gap-2 [&>*]:flex-1">
          {owes && <Button onClick={() => setSheet('pay')}>Take payment</Button>}
          <Button variant="secondary" onClick={() => setSheet('edit')}>
            Edit
          </Button>
        </div>
      }
    >
      <section className={cx('mb-5 rounded-3xl p-5', owes ? 'bg-warn-soft' : 'bg-white')}>
        <p className="text-[14px] font-semibold text-ink-muted">{owes ? 'Owes the shop' : c.owed_cents < 0 ? 'In credit' : 'Balance'}</p>
        <p className="tabular mt-1 text-[34px] leading-tight font-bold text-plum">{c.owed_cents === 0 ? 'Paid up' : formatKes(Math.abs(c.owed_cents))}</p>
        {owes && <p className="text-[13px] text-ink-muted">Taken on “to pay” and not yet paid.</p>}
        {c.owed_cents < 0 && <p className="text-[13px] text-ink-muted">From returns credited to their account. It comes off their next “to pay”.</p>}
      </section>

      {(c.phone || c.notes) && (
        <ListSection>
          {c.phone && (
            <DetailRow label="Phone">
              <a href={`tel:${c.phone}`} className="text-rose-dark underline-offset-2 active:underline">
                {formatPhone(c.phone)}
              </a>
            </DetailRow>
          )}
          {c.notes && <DetailRow label="Notes">{c.notes}</DetailRow>}
        </ListSection>
      )}

      {loading && <Loading />}

      {!!detail?.account_payments.length && (
        <ListSection title="Payments towards what they owe">
          {detail.account_payments.map((p) => (
            <ButtonRow
              key={p.id}
              disabled={!canVoid || p.voided}
              onClick={() => setVoiding(p)}
              title={<span className={cx(p.voided && 'text-ink-muted line-through')}>{formatDateTime(p.created_at)}</span>}
              subtitle={[p.method_label, p.mpesa_code, p.received_by?.name, p.voided && `voided: ${p.void_reason}`].filter(Boolean).join(' · ')}
              trailing={<span className={cx('tabular text-[15px] font-semibold', p.voided ? 'text-ink-muted line-through' : 'text-plum')}>{formatKes(p.amount_cents)}</span>}
              chevron={false}
            />
          ))}
        </ListSection>
      )}

      {!!detail?.orders.length && (
        <ListSection title="Custom orders">
          {detail.orders.map((o) => (
            <div key={o.id} className="flex items-start justify-between gap-3 px-4 py-3">
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold text-plum">
                  {o.number} · {o.status_label}
                </span>
                <span className="block truncate text-[13px] text-ink-muted">{o.lines?.map((l) => l.description).join(', ')}</span>
              </span>
              <span className="tabular shrink-0 text-right text-[15px]">
                {formatKes(o.total_cents)}
                {o.balance_cents > 0 && <span className="block text-[12px] font-semibold text-warn">Balance {formatKes(o.balance_cents)}</span>}
              </span>
            </div>
          ))}
        </ListSection>
      )}

      {detail && (
        <ListSection title="What they bought">
          {detail.sales.length === 0 && <p className="px-4 py-5 text-center text-[14px] text-ink-muted">No sales yet.</p>}
          {detail.sales.map((s) => (
            <LinkRow
              key={s.id}
              to="/day-book/sales/$saleId"
              params={{ saleId: String(s.id) }}
              search={{ date: nairobiDate(s.created_at) }}
              title={<span className={cx(s.status === 'voided' && 'text-ink-muted line-through')}>{s.lines?.map((l) => l.description).join(', ') || s.number}</span>}
              subtitle={`${s.number} · ${formatDateTime(s.created_at)}${s.payments?.some((p) => p.method === 'account') ? ' · to pay' : ''}`}
              trailing={
                <span className="flex flex-col items-end gap-1">
                  <span className="tabular text-[15px] font-semibold text-plum">{formatKes(s.total_cents)}</span>
                  {s.status === 'voided' && <Pill tone="muted">Voided</Pill>}
                </span>
              }
              chevron={false}
            />
          ))}
        </ListSection>
      )}

      {sheet === 'edit' && <CustomerFormSheet customer={c} onClose={() => setSheet(null)} onSaved={() => setSheet(null)} />}
      {sheet === 'pay' && <AccountPaymentSheet customer={c} onClose={() => setSheet(null)} />}
      {voiding && (
        <VoidSheet
          title="Void this payment?"
          description={`${c.name} · ${formatKes(voiding.amount_cents)}`}
          explanation="The amount goes back onto what they owe. The payment stays on record, crossed out, with your name and reason."
          onClose={() => setVoiding(null)}
          onVoid={async (reason) => {
            await api.voidAccountPayment(voiding.id, reason)
            for (const queryKey of [CUSTOMERS_KEY, ['day-book'], ['dashboard']]) void qc.invalidateQueries({ queryKey: [...queryKey] })
            toast.success('Payment voided.')
            setVoiding(null)
          }}
        />
      )}
    </Screen>
  )
}
