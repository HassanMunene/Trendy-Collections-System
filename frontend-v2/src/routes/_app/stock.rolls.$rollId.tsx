import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { toProblem } from '../../api/client'
import type { Movement, Roll } from '../../api/types'
import { useCan } from '../../auth/useMe'
import { DetailRow, ListSection } from '../../components/List'
import { Button, ErrorNotice, Loading, Pill } from '../../components/ui'
import { Screen } from '../../layout/Screen'
import { formatChange, formatDate, formatKes, formatMetres, formatPhone } from '../../lib/units'
import { History } from '../../stock/History'
import { movementLabel, rollQuery } from '../../stock/queries'
import { RollCountSheet } from '../../stock/RollCountSheet'

export const Route = createFileRoute('/_app/stock/rolls/$rollId')({ component: RollScreen })

/** One physical roll: what's left on it, where it came from, and every cut. */
function RollScreen() {
  const id = Number(Route.useParams().rollId)
  const roll = useQuery(rollQuery(id))
  if (!roll.data) {
    return (
      <Screen title="Roll" back="/stock">
        {roll.error ? <ErrorNotice problem={toProblem(roll.error)} onRetry={() => roll.refetch()} /> : <Loading />}
      </Screen>
    )
  }
  return <RollDetail roll={roll.data.data} movements={roll.data.movements} />
}

function RollDetail({ roll, movements }: { roll: Roll; movements: Movement[] }) {
  const canAdjust = useCan('adjust_stock')
  const [counting, setCounting] = useState(false)
  const f = roll.fabric
  const difference = roll.stated_cm !== null ? roll.received_cm - roll.stated_cm : null
  const costPerMetre = roll.cost_cents !== undefined && roll.received_cm > 0 ? Math.round((roll.cost_cents * 100) / roll.received_cm) : null
  const pct = roll.received_cm > 0 ? Math.min(100, Math.round((roll.balance_cm / roll.received_cm) * 100)) : 0

  return (
    <Screen
      title={`Roll ${roll.tag}`}
      subtitle={f?.display_name}
      back="/stock"
      bottom={
        canAdjust && roll.status === 'active' ? (
          <Button variant="secondary" block onClick={() => setCounting(true)}>
            Correct the length
          </Button>
        ) : undefined
      }
    >
      <section className="mb-5 rounded-3xl bg-white p-5">
        <p className="text-[14px] font-semibold text-ink-muted">Left on this roll</p>
        <p className="tabular mt-1 text-[36px] leading-none font-bold text-plum">{formatMetres(roll.balance_cm)}</p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-blush-200" aria-hidden>
          <div className={`h-full rounded-full ${roll.is_low ? 'bg-warn' : 'bg-rose'}`} style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-[13px] text-ink-muted">
          Received {formatMetres(roll.received_cm)} on {formatDate(roll.created_at)}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {roll.is_low && <Pill tone="warn">Running low</Pill>}
          {roll.status !== 'active' && <Pill tone="muted">{roll.status === 'finished' ? 'Finished' : 'Written off'}</Pill>}
        </div>
      </section>

      {f && (
        <ListSection title="Fabric">
          <Link to="/stock/fabrics/$fabricId" params={{ fabricId: String(f.id) }} search className="flex min-h-14 items-center justify-between gap-3 px-4 py-2.5 active:bg-blush-100">
            <span className="min-w-0">
              <span className="block truncate text-[16px] font-semibold text-plum">{f.display_name}</span>
              <span className="block text-[13px] text-ink-muted">{[f.code, f.retail_price_cents_per_m != null ? `${formatKes(f.retail_price_cents_per_m)}/m` : null].filter(Boolean).join(' · ')}</span>
            </span>
            <span className="text-[14px] font-semibold text-rose-dark">Open</span>
          </Link>
        </ListSection>
      )}

      <ListSection title="This roll">
        {roll.stated_cm !== null && <DetailRow label="Supplier said">{formatMetres(roll.stated_cm)}</DetailRow>}
        <DetailRow label="Measured when received">{formatMetres(roll.received_cm)}</DetailRow>
        {difference !== null && difference !== 0 && (
          <DetailRow label="Difference">
            <span className={difference < 0 ? 'text-danger' : 'text-success'}>{formatChange(difference)}</span>
          </DetailRow>
        )}
        {roll.location && <DetailRow label="Kept at">{roll.location}</DetailRow>}
        {roll.dye_lot && <DetailRow label="Dye lot">{roll.dye_lot}</DetailRow>}
        {roll.remnant_alert_cm ? <DetailRow label="Warn at">{formatMetres(roll.remnant_alert_cm)}</DetailRow> : null}
        {roll.purchase_date && <DetailRow label="Bought on">{formatDate(roll.purchase_date)}</DetailRow>}
        {roll.received_by && <DetailRow label="Received by">{roll.received_by.name}</DetailRow>}
        {roll.cost_cents !== undefined && <DetailRow label="Cost">{formatKes(roll.cost_cents)}{costPerMetre !== null && <span className="block text-[13px] font-normal text-ink-muted">{formatKes(costPerMetre)} per metre</span>}</DetailRow>}
        {roll.supplier && <DetailRow label="Supplier">{[roll.supplier.name, roll.supplier.building, roll.supplier.stall, formatPhone(roll.supplier.phone)].filter(Boolean).join(' · ')}</DetailRow>}
        {roll.invoice_ref && <DetailRow label="Receipt number">{roll.invoice_ref}</DetailRow>}
        {roll.included_services && <DetailRow label="Included">{roll.included_services}</DetailRow>}
        {roll.notes && <DetailRow label="Notes">{roll.notes}</DetailRow>}
      </ListSection>

      <History
        entries={movements.map((m) => ({
          id: m.id,
          label: movementLabel(m.kind),
          note: m.note,
          actor: m.actor?.name,
          at: m.created_at,
          change: m.change_cm,
          changeText: formatChange(m.change_cm),
          afterText: formatMetres(m.balance_after_cm),
        }))}
      />

      {counting && <RollCountSheet roll={roll} onClose={() => setCounting(false)} />}
    </Screen>
  )
}
