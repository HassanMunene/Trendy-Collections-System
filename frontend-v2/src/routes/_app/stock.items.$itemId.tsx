import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { toProblem } from '../../api/client'
import type { StockItem, StockItemMovement } from '../../api/types'
import { useCan } from '../../auth/useMe'
import { Swatch } from '../../components/Choice'
import { DetailRow, ListSection } from '../../components/List'
import { Button, ErrorNotice, Loading, Pill } from '../../components/ui'
import { Screen } from '../../layout/Screen'
import { formatKes, formatPhone, quantityLabel } from '../../lib/units'
import { History } from '../../stock/History'
import { ProductFormSheet } from '../../stock/ProductFormSheet'
import { movementLabel, productQuery } from '../../stock/queries'
import { StockChangeSheet } from '../../stock/StockChangeSheet'

export const Route = createFileRoute('/_app/stock/items/$itemId')({ component: ItemScreen })

/** A product for sale, or one of the shop's supplies: what's on the shelf and every change to it. */
function ItemScreen() {
  const id = Number(Route.useParams().itemId)
  const item = useQuery(productQuery(id))

  if (!item.data) {
    return (
      <Screen title="Stock" back="/stock">
        {item.error ? <ErrorNotice problem={toProblem(item.error)} onRetry={() => item.refetch()} /> : <Loading />}
      </Screen>
    )
  }
  return <ItemDetail item={item.data.data} movements={item.data.movements} />
}

function ItemDetail({ item, movements }: { item: StockItem; movements: StockItemMovement[] }) {
  const canEdit = useCan('manage_catalogue')
  const canReceive = useCan('receive_stock')
  const canCount = useCan('adjust_stock')
  const [sheet, setSheet] = useState<'edit' | 'receive' | 'count' | null>(null)
  const counted = item.tracks_stock
  const out = counted && item.quantity === 0
  const actions = [counted && canReceive && 'receive', counted && canCount && 'count', item.is_product && canEdit && 'edit'].filter(Boolean)

  return (
    <Screen
      title={item.is_product ? [item.colour?.name, item.variant].filter(Boolean).join(' · ') || item.name : item.name}
      subtitle={item.is_product ? item.category?.name : 'Supply'}
      back="/stock"
      bottom={
        actions.length ? (
          <div className="flex gap-2 [&>*]:flex-1">
            {counted && canReceive && <Button onClick={() => setSheet('receive')}>Add stock</Button>}
            {counted && canCount && (
              <Button variant="secondary" onClick={() => setSheet('count')}>
                Correct count
              </Button>
            )}
            {item.is_product && canEdit && (
              <Button variant="secondary" onClick={() => setSheet('edit')}>
                Edit
              </Button>
            )}
          </div>
        ) : undefined
      }
    >
      <section className="mb-5 rounded-3xl bg-white p-5">
        <p className="text-[14px] font-semibold text-ink-muted">{counted ? (item.is_product ? 'On the shelf' : 'In the store') : 'Service'}</p>
        <p className={`tabular mt-1 text-[34px] leading-tight font-bold ${out ? 'text-danger' : 'text-plum'}`}>{counted ? quantityLabel(item.quantity, item.unit) : 'Not counted'}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {out && <Pill tone="danger">Sold out</Pill>}
          {!out && item.is_low && <Pill tone="warn">Running low</Pill>}
          {!item.active && <Pill tone="muted">Hidden from the counter</Pill>}
        </div>
      </section>

      <ListSection>
        {item.is_product && <DetailRow label="Asking price">{item.price_cents === null ? 'Not set' : `${formatKes(item.price_cents)} per ${item.unit}`}</DetailRow>}
        {item.colour && (
          <DetailRow label="Colour">
            <span className="inline-flex items-center gap-2">
              <Swatch name={item.colour.name} size={16} />
              {item.colour.name}
            </span>
          </DetailRow>
        )}
        {item.variant && <DetailRow label="Type or size">{item.variant}</DetailRow>}
        {item.reorder_level !== null && <DetailRow label="Warn when down to">{quantityLabel(item.reorder_level, item.unit)}</DetailRow>}
        {item.cost_cents !== undefined && <DetailRow label={item.is_product ? 'Cost per unit' : 'Total paid'}>{formatKes(item.cost_cents)}</DetailRow>}
        {item.supplier && <DetailRow label="Supplier">{[item.supplier.name, formatPhone(item.supplier.phone)].filter(Boolean).join(' · ')}</DetailRow>}
        {item.location && <DetailRow label="Kept at">{item.location}</DetailRow>}
        {item.sku && <DetailRow label="Code">{item.sku}</DetailRow>}
        {item.notes && <DetailRow label="Notes">{item.notes}</DetailRow>}
      </ListSection>

      {counted && (
        <History
          entries={movements.map((m) => ({
            id: m.id,
            label: movementLabel(m.kind),
            note: m.note,
            actor: m.actor?.name,
            at: m.created_at,
            change: m.change_qty,
            changeText: `${m.change_qty > 0 ? '+' : '−'}${Math.abs(m.change_qty)}`,
            afterText: String(m.balance_after),
          }))}
        />
      )}

      {sheet === 'edit' && <ProductFormSheet product={item} onClose={() => setSheet(null)} onSaved={() => setSheet(null)} />}
      {(sheet === 'receive' || sheet === 'count') && <StockChangeSheet item={item} mode={sheet} onClose={() => setSheet(null)} />}
    </Screen>
  )
}
