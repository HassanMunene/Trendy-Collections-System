import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { toProblem } from '../../api/client'
import { api } from '../../api/endpoints'
import type { Fabric } from '../../api/types'
import { useCan } from '../../auth/useMe'
import { Swatch } from '../../components/Choice'
import { DetailRow, LinkRow, ListSection } from '../../components/List'
import { useToast } from '../../components/toast-context'
import { Button, ErrorNotice, Loading, Pill } from '../../components/ui'
import { Screen } from '../../layout/Screen'
import { formatKes, formatMetres } from '../../lib/units'
import { draftToFabricPayload, fabricToDraft } from '../../stock/fabricDraft'
import { FabricFormSheet } from '../../stock/FabricFormSheet'
import { refreshStock } from '../../stock/invalidate'
import { fabricQuery, OPACITY_LABEL } from '../../stock/queries'

export const Route = createFileRoute('/_app/stock/fabrics/$fabricId')({ component: FabricScreen })

/** One fabric design and the rolls of it in the shop. */
function FabricScreen() {
  const id = Number(Route.useParams().fabricId)
  const fabric = useQuery(fabricQuery(id))
  if (!fabric.data) {
    return (
      <Screen title="Fabric" back="/stock">
        {fabric.error ? <ErrorNotice problem={toProblem(fabric.error)} onRetry={() => fabric.refetch()} /> : <Loading />}
      </Screen>
    )
  }
  return <FabricDetail fabric={fabric.data} />
}

function FabricDetail({ fabric: f }: { fabric: Fabric }) {
  const canManage = useCan('manage_catalogue')
  const canReceive = useCan('receive_stock')
  const qc = useQueryClient()
  const toast = useToast()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const rolls = useQuery({ queryKey: ['rolls', { fabric: f.id }], queryFn: () => api.rolls({ fabric_id: f.id, status: 'active', sort: 'balance_asc' }) })
  const total = rolls.data?.data.reduce((s, r) => s + r.balance_cm, 0) ?? f.balance_cm ?? 0

  async function setActive(active: boolean) {
    setBusy(true)
    try {
      const { payload } = draftToFabricPayload(fabricToDraft(f))
      const result = await api.updateFabric(f.id, { ...payload, active })
      qc.setQueryData(['fabric', f.id], result)
      refreshStock(qc)
      toast.success(active ? 'Back in the catalogue.' : 'Marked as no longer sold.')
    } catch (err) {
      toast.error(toProblem(err).message)
    } finally {
      setBusy(false)
    }
  }

  const details: [string, string | null | undefined][] = [
    ['Selling price', f.retail_price_cents_per_m != null ? `${formatKes(f.retail_price_cents_per_m)} / m` : 'Not set'],
    ['Category', f.category?.name],
    ['Material', f.material_type?.name],
    ['Texture or finish', f.texture?.name],
    ['Design', f.design],
    ['Light', OPACITY_LABEL[f.opacity]],
    ['Width', f.width_cm ? `${f.width_cm} cm` : ''],
    ['Weight', f.weight_gsm ? `${f.weight_gsm} gsm` : ''],
    ['Shade code', f.shade_code],
    ['Warn at', f.reorder_threshold_cm != null ? formatMetres(f.reorder_threshold_cm) : ''],
    ['Care', f.care_instructions],
  ]

  return (
    <Screen
      title={f.display_name}
      subtitle={`${f.code}${f.active ? '' : ' · no longer sold'}`}
      back="/stock"
      bottom={
        canReceive || canManage ? (
          <div className="flex gap-2 [&>*]:flex-1">
            {canReceive && f.active && (
              <Button onClick={() => navigate({ to: '/stock/receive', search: { fabric: f.id } })}>Receive a roll</Button>
            )}
            {canManage && (
              <Button variant="secondary" onClick={() => setEditing(true)}>
                Edit
              </Button>
            )}
          </div>
        ) : undefined
      }
    >
      <section className="mb-5 flex items-center gap-4 rounded-3xl bg-white p-5">
        <Swatch name={f.colour?.name} size={56} />
        <div className="min-w-0">
          <p className="text-[14px] font-semibold text-ink-muted">In stock</p>
          <p className="tabular text-[30px] leading-tight font-bold text-plum">{formatMetres(total)}</p>
          <p className="text-[13px] text-ink-muted">
            on {rolls.data?.data.length ?? f.rolls_in_stock ?? 0} {(rolls.data?.data.length ?? f.rolls_in_stock) === 1 ? 'roll' : 'rolls'}
          </p>
        </div>
      </section>

      <ListSection title="Rolls">
        {rolls.isLoading && <Loading />}
        {rolls.error && <ErrorNotice problem={toProblem(rolls.error)} onRetry={() => rolls.refetch()} />}
        {rolls.data?.data.length === 0 && <p className="px-4 py-5 text-center text-[14px] text-ink-muted">No rolls of this fabric in the shop.</p>}
        {rolls.data?.data.map((r) => (
          <LinkRow
            key={r.id}
            to="/stock/rolls/$rollId"
            params={{ rollId: String(r.id) }}
            search={(prev) => prev}
            title={`Roll ${r.tag}`}
            subtitle={[r.location, r.dye_lot && `Lot ${r.dye_lot}`].filter(Boolean).join(' · ') || `Received ${formatMetres(r.received_cm)}`}
            trailing={
              <span className="flex flex-col items-end gap-1">
                <span className="tabular text-[15px] font-semibold text-plum">{formatMetres(r.balance_cm)}</span>
                {r.is_low && <Pill tone="warn">Low</Pill>}
              </span>
            }
            chevron={false}
          />
        ))}
      </ListSection>

      <ListSection title="Details">
        {details
          .filter(([, v]) => v)
          .map(([label, value]) => (
            <DetailRow key={label} label={label}>
              {value}
            </DetailRow>
          ))}
      </ListSection>

      {canManage && (
        <div className="grid gap-1 text-center">
          <Button variant="ghost" busy={busy} onClick={() => setActive(!f.active)}>
            {f.active ? 'Mark as no longer sold' : 'Sell this fabric again'}
          </Button>
          <p className="text-[12px] text-ink-muted">Fabrics are never deleted: rolls and history refer to them.</p>
        </div>
      )}

      {editing && <FabricFormSheet fabric={f} onClose={() => setEditing(false)} onSaved={() => setEditing(false)} />}
    </Screen>
  )
}
