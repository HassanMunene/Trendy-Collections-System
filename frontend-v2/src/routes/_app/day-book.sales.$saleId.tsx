import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { toProblem } from '../../api/client'
import { api } from '../../api/endpoints'
import type { DayBook, Sale } from '../../api/types'
import { useCan } from '../../auth/useMe'
import { DetailRow, ListSection } from '../../components/List'
import { PrintReceiptButton } from '../../components/PrintReceiptButton'
import { useToast } from '../../components/toast-context'
import { Button, ErrorNotice, Loading, Notice } from '../../components/ui'
import { VoidSheet } from '../../components/VoidSheet'
import { saleName, saleQuery } from '../../day-book/queries'
import { ReturnSheet } from '../../day-book/ReturnSheet'
import { Screen } from '../../layout/Screen'
import { useWide } from '../../layout/useWide'
import { CUSTOMERS_KEY, PRODUCTS_KEY } from '../../lib/useCatalogue'
import { formatDateTime, formatKes, formatMetres, quantityLabel } from '../../lib/units'

export const Route = createFileRoute('/_app/day-book/sales/$saleId')({ component: SaleScreen })

/** One sale from the book: what was bought, how it was paid, and what can still be done with it. */
function SaleScreen() {
  const id = Number(Route.useParams().saleId)
  const qc = useQueryClient()
  // Usually already loaded with the day; shown straight away while it refreshes.
  const sale = useQuery({
    ...saleQuery(id),
    initialData: () => {
      for (const [, book] of qc.getQueriesData<DayBook>({ queryKey: ['day-book'] })) {
        const found = book?.sales.find((s) => s.id === id)
        if (found) return found
      }
      return undefined
    },
    initialDataUpdatedAt: 0,
  })

  if (sale.error) {
    return (
      <Screen title="Sale" back="/day-book">
        <ErrorNotice problem={toProblem(sale.error)} onRetry={() => sale.refetch()} />
      </Screen>
    )
  }
  if (!sale.data) {
    return (
      <Screen title="Sale" back="/day-book">
        <Loading />
      </Screen>
    )
  }
  return <SaleDetail key={sale.data.id} sale={sale.data} />
}

function SaleDetail({ sale }: { sale: Sale }) {
  const qc = useQueryClient()
  const toast = useToast()
  const computer = useWide()
  const canVoid = useCan('void_sales')
  const canReturn = useCan('take_returns')
  const [sheet, setSheet] = useState<'void' | 'return' | null>(null)

  const hasReturns = (sale.returns?.length ?? 0) > 0
  const returnable = canReturn && sale.status === 'posted' && (sale.lines ?? []).some((l) => l.kind === 'product' && (l.quantity ?? 0) > l.returned_quantity)
  const voidable = canVoid && sale.status === 'posted' && !hasReturns && !sale.approval
  const updated = (s: Sale) => {
    qc.setQueryData(saleQuery(s.id).queryKey, s)
    setSheet(null)
  }

  return (
    <Screen
      title={`Sale ${sale.number}`}
      subtitle={`${saleName(sale)} · ${formatDateTime(sale.created_at)}`}
      back="/day-book"
      bottom={
        computer || returnable || voidable ? (
          <div className="flex flex-wrap gap-2 [&>*]:flex-1">
            <PrintReceiptButton sale={sale} copy />
            {returnable && (
              <Button variant="secondary" onClick={() => setSheet('return')}>
                Return items
              </Button>
            )}
            {voidable && (
              <Button variant="danger" onClick={() => setSheet('void')}>
                Void sale
              </Button>
            )}
          </div>
        ) : undefined
      }
    >
      {sale.status === 'voided' && (
        <Notice tone="warn" className="mb-5">
          Voided by {sale.voided_by?.name} on {formatDateTime(sale.voided_at)}: {sale.void_reason}
        </Notice>
      )}

      <ListSection title="Items">
        {sale.lines?.map((l) => (
          <div key={l.id} className="flex justify-between gap-3 px-4 py-3">
            <span className="min-w-0">
              <span className="block text-[16px] font-semibold text-plum">{l.description}</span>
              <span className="text-[13px] text-ink-muted">
                {l.kind === 'fabric' ? formatMetres(l.length_cm) : quantityLabel(l.quantity ?? 0, l.unit)}
                {l.asking_total_cents !== null && l.asking_total_cents > l.total_cents && ` · asking ${formatKes(l.asking_total_cents)}`}
                {l.returned_quantity > 0 && <span className="font-semibold text-warn"> · {l.returned_quantity} returned</span>}
              </span>
            </span>
            <span className="tabular text-[16px] font-semibold">{formatKes(l.total_cents)}</span>
          </div>
        ))}
        <div className="flex items-baseline justify-between px-4 py-3">
          <span className="font-semibold text-ink-muted">Total</span>
          <span className="tabular text-[24px] font-bold text-plum">{formatKes(sale.total_cents)}</span>
        </div>
      </ListSection>

      {sale.returns?.map((r) => (
        <Notice key={r.id} className="mb-3">
          <strong>{r.number}</strong>: {r.refund_label}
          {r.refund_cents > 0 && ` ${formatKes(r.refund_cents)}`} · {r.reason} · {r.created_by?.name}, {formatDateTime(r.created_at)}
        </Notice>
      ))}
      {sale.approval && <Notice className="mb-5">Sold from goods on approval ({sale.approval.number}).</Notice>}

      <ListSection title="Paid">
        {(sale.payments ?? []).length === 0 && <DetailRow label="Payment">None</DetailRow>}
        {sale.payments?.map((p) => (
          <DetailRow key={p.id} label={p.method_label}>
            {formatKes(p.amount_cents)}
            {p.mpesa_code && <span className="tabular block text-[13px] font-normal text-ink-muted">{p.mpesa_code}</span>}
          </DetailRow>
        ))}
      </ListSection>

      <ListSection>
        <DetailRow label="Customer">{sale.customer ? `${sale.customer.name}${sale.customer.stall ? ` · ${sale.customer.stall}` : ''}` : sale.customer_name || 'Walk-in'}</DetailRow>
        <DetailRow label="Served by">{sale.sold_by?.name ?? '—'}</DetailRow>
        {sale.note && <DetailRow label="Note">{sale.note}</DetailRow>}
      </ListSection>

      {sheet === 'return' && <ReturnSheet sale={sale} onClose={() => setSheet(null)} onReturned={updated} />}
      {sheet === 'void' && (
        <VoidSheet
          title={`Void sale ${sale.number}?`}
          description={`${saleName(sale)} · ${formatKes(sale.total_cents)}`}
          explanation="The goods go back on the shelf and the payments stop counting. The sale stays in the book, crossed out, with your name and reason."
          action="Void sale"
          onClose={() => setSheet(null)}
          onVoid={async (reason) => {
            const voided = await api.voidSale(sale.id, reason)
            for (const queryKey of [['day-book'], PRODUCTS_KEY, CUSTOMERS_KEY, ['dashboard']]) void qc.invalidateQueries({ queryKey })
            toast.success(`Sale ${voided.number} voided. Stock is back on the shelf.`)
            updated(voided)
          }}
        />
      )}
    </Screen>
  )
}
