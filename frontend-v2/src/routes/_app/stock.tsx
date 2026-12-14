import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Box, PackagePlus, Plus, Ruler } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toProblem } from '../../api/client'
import { api } from '../../api/endpoints'
import type { StockItem } from '../../api/types'
import { useCan } from '../../auth/useMe'
import { Chip, ChipRow, Segmented, Swatch } from '../../components/Choice'
import { ButtonRow, LinkRow, ListSection, RowIcon } from '../../components/List'
import { SearchInput } from '../../components/SearchInput'
import { Button, EmptyState, ErrorNotice, IconButton, Loading, Pill } from '../../components/ui'
import { Screen } from '../../layout/Screen'
import { Sheet } from '../../layout/Sheet'
import { SplitView } from '../../layout/SplitView'
import { cx } from '../../lib/cx'
import { useProductCategories, useProducts } from '../../lib/useCatalogue'
import { useDebounced } from '../../lib/useDebounced'
import { formatKes, formatMetres, quantityLabel } from '../../lib/units'
import { FabricFormSheet } from '../../stock/FabricFormSheet'
import { ProductFormSheet } from '../../stock/ProductFormSheet'
import { SupplyFormSheet } from '../../stock/SupplyFormSheet'

type Tab = 'products' | 'fabric' | 'supplies'
type Show = 'low' | 'out' | 'hidden'

interface StockSearch {
  tab?: Tab
  show?: Show
  kind?: number
}

export const Route = createFileRoute('/_app/stock')({
  validateSearch: (s: Record<string, unknown>): StockSearch => ({
    tab: s.tab === 'fabric' || s.tab === 'supplies' ? s.tab : undefined,
    show: s.show === 'low' || s.show === 'out' || s.show === 'hidden' ? s.show : undefined,
    kind: Number.isInteger(Number(s.kind)) && Number(s.kind) > 0 ? Number(s.kind) : undefined,
  }),
  component: () => <SplitView list={<Stock />} />,
})

/** Everything on the shelves: products for sale, fabric on rolls, and the shop's own supplies. */
function Stock() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const tab = search.tab ?? 'products'
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState<Tab | null>(null)
  const [receiving, setReceiving] = useState(false)
  const canManage = useCan('manage_catalogue')
  const canReceive = useCan('receive_stock')

  const setSearch = (next: Partial<StockSearch>) => navigate({ search: (prev) => ({ ...prev, ...next }), replace: true })
  const canAdd = tab === 'supplies' ? canReceive : canManage

  return (
    <Screen
      title="Stock"
      actions={
        canAdd ? (
          <IconButton label={tab === 'products' ? 'Add a product' : tab === 'fabric' ? 'New fabric' : 'New supply'} onClick={() => setAdding(tab)}>
            <Plus className="size-6" />
          </IconButton>
        ) : undefined
      }
      toolbar={
        <div className="grid gap-2.5">
          <Segmented
            label="What to show"
            value={tab}
            onChange={(t) => {
              setQ('')
              void navigate({ search: { tab: t === 'products' ? undefined : t }, replace: true })
            }}
            options={[
              { key: 'products', label: 'Products' },
              { key: 'fabric', label: 'Fabric' },
              { key: 'supplies', label: 'Supplies' },
            ]}
          />
          <SearchInput
            value={q}
            onChange={setQ}
            placeholder={tab === 'products' ? 'Colour, type or code' : tab === 'fabric' ? 'Code, colour, material' : 'Name, code or supplier'}
            aria-label="Search stock"
          />
        </div>
      }
      bottom={
        canReceive ? (
          <Button block onClick={() => setReceiving(true)}>
            <PackagePlus className="size-5" aria-hidden />
            Receive stock
          </Button>
        ) : undefined
      }
    >
      {tab === 'products' && <Products q={q} show={search.show} kind={search.kind} onFilter={setSearch} />}
      {tab === 'fabric' && <Fabrics q={q} show={search.show} onFilter={setSearch} />}
      {tab === 'supplies' && <Supplies q={q} low={search.show === 'low'} onFilter={setSearch} />}

      {adding === 'products' && <ProductFormSheet product={null} onClose={() => setAdding(null)} onSaved={(p) => { setAdding(null); void navigate({ to: '/stock/items/$itemId', params: { itemId: String(p.id) }, search: (prev) => prev }) }} />}
      {adding === 'fabric' && <FabricFormSheet onClose={() => setAdding(null)} onSaved={(f) => { setAdding(null); void navigate({ to: '/stock/fabrics/$fabricId', params: { fabricId: String(f.id) }, search: (prev) => prev }) }} />}
      {adding === 'supplies' && <SupplyFormSheet onClose={() => setAdding(null)} onSaved={(i) => { setAdding(null); void navigate({ to: '/stock/items/$itemId', params: { itemId: String(i.id) }, search: (prev) => prev }) }} />}
      {receiving && (
        <Sheet onClose={() => setReceiving(false)} title="Receive stock" description="What came in?">
          <ListSection>
            <ButtonRow
              onClick={() => {
                setReceiving(false)
                void navigate({ to: '/stock/receive', search: (prev) => prev })
              }}
              leading={<RowIcon tone="rose"><Ruler className="size-5" /></RowIcon>}
              title="Fabric roll"
              subtitle="Measured in metres, tagged and tracked as a roll"
            />
            <ButtonRow
              onClick={() => {
                setReceiving(false)
                void navigate({ search: { tab: 'products' }, replace: true })
              }}
              leading={<RowIcon><Box className="size-5" /></RowIcon>}
              title="Ready-made products"
              subtitle="Open the product, then tap Add stock"
            />
            <ButtonRow
              onClick={() => {
                setReceiving(false)
                setAdding('supplies')
              }}
              leading={<RowIcon><PackagePlus className="size-5" /></RowIcon>}
              title="Supplies"
              subtitle="Hangers, hooks, tape, lining"
            />
          </ListSection>
        </Sheet>
      )}
    </Screen>
  )
}

const matchesShow = (p: StockItem, show: Show | undefined) => {
  if (show === 'hidden') return !p.active
  if (!p.active) return false
  if (show === 'low') return p.is_low
  if (show === 'out') return p.tracks_stock && p.quantity === 0
  return true
}

function Products({ q, show, kind, onFilter }: { q: string; show?: Show; kind?: number; onFilter: (s: Partial<StockSearch>) => void }) {
  const products = useProducts(true)
  const categories = useProductCategories()
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const all = products.data ?? []
  const matchesWords = (p: StockItem) => words.every((w) => p.name.toLowerCase().includes(w) || (p.sku ?? '').toLowerCase().includes(w))
  const visible = all.filter((p) => (kind === undefined || p.category?.id === kind) && matchesShow(p, show) && matchesWords(p))
  const counts = {
    low: all.filter((p) => matchesShow(p, 'low')).length,
    out: all.filter((p) => matchesShow(p, 'out')).length,
    hidden: all.filter((p) => !p.active).length,
  }
  const kinds = (categories.data ?? []).filter((c) => all.some((p) => p.category?.id === c.id))
  const groups = useMemo(() => {
    const m = new Map<string, StockItem[]>()
    for (const p of visible) m.set(p.category?.name ?? 'Other', [...(m.get(p.category?.name ?? 'Other') ?? []), p])
    return [...m.entries()]
  }, [visible])

  const toggle = (s: Show) => onFilter({ show: show === s ? undefined : s })

  return (
    <>
      <div className="mb-4 grid gap-2">
        <ChipRow>
          <Chip active={kind === undefined} onClick={() => onFilter({ kind: undefined })}>
            All kinds
          </Chip>
          {kinds.map((c) => (
            <Chip key={c.id} active={kind === c.id} onClick={() => onFilter({ kind: kind === c.id ? undefined : c.id })}>
              {c.name}
            </Chip>
          ))}
        </ChipRow>
        <ChipRow>
          <Chip active={show === 'low'} onClick={() => toggle('low')}>
            Running low · {counts.low}
          </Chip>
          <Chip active={show === 'out'} onClick={() => toggle('out')}>
            Sold out · {counts.out}
          </Chip>
          {counts.hidden > 0 && (
            <Chip active={show === 'hidden'} onClick={() => toggle('hidden')}>
              Hidden · {counts.hidden}
            </Chip>
          )}
        </ChipRow>
      </div>

      {products.error && <ErrorNotice problem={toProblem(products.error)} onRetry={() => products.refetch()} />}
      {products.isLoading && <Loading />}
      {products.data && all.length === 0 && <EmptyState title="No products yet">Add each curtain colour, sheer, pillow case and rod the shop sells, with its asking price.</EmptyState>}
      {products.data && all.length > 0 && visible.length === 0 && <p className="py-8 text-center text-[14px] text-ink-muted">Nothing matches. Try another word or filter.</p>}

      {groups.map(([name, items]) => (
        <ListSection key={name} title={`${name} · ${items.length}`}>
          {items.map((p) => (
            <ItemRow key={p.id} item={p} />
          ))}
        </ListSection>
      ))}
    </>
  )
}

function ItemRow({ item: p }: { item: StockItem }) {
  const out = p.tracks_stock && p.quantity === 0
  return (
    <LinkRow
      to="/stock/items/$itemId"
      params={{ itemId: String(p.id) }}
      search={(prev) => prev}
      leading={p.is_product ? <Swatch name={p.colour?.name} /> : <RowIcon><Box className="size-5" /></RowIcon>}
      title={<span className={cx(!p.active && 'text-ink-muted line-through')}>{p.is_product ? [p.colour?.name, p.variant].filter(Boolean).join(' · ') || p.name : p.name}</span>}
      subtitle={p.is_product ? (p.price_cents === null ? 'No asking price' : `${formatKes(p.price_cents)} / ${p.unit}`) : [p.sku, p.location].filter(Boolean).join(' · ') || undefined}
      trailing={
        <span className="flex flex-col items-end gap-1">
          <span className={cx('tabular text-[14px] font-semibold', out ? 'text-danger' : 'text-plum')}>{p.tracks_stock ? quantityLabel(p.quantity, p.unit) : 'Service'}</span>
          {out ? <Pill tone="danger">Out</Pill> : p.is_low && <Pill tone="warn">Low</Pill>}
        </span>
      }
      chevron={false}
    />
  )
}

function Fabrics({ q, show, onFilter }: { q: string; show?: Show; onFilter: (s: Partial<StockSearch>) => void }) {
  const lowRolls = show === 'low'
  const hidden = show === 'hidden'
  const fabrics = useQuery({ queryKey: ['fabrics', { includeInactive: hidden }], queryFn: () => api.fabrics({ include_inactive: hidden }), enabled: !lowRolls })
  const term = useDebounced(q.trim())
  const rolls = useQuery({
    queryKey: ['rolls', { low: 1, q: term }],
    queryFn: () => api.rolls({ low: 1, status: 'active', q: term || undefined, sort: 'balance_asc' }),
    enabled: lowRolls,
    placeholderData: keepPreviousData,
  })
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = (fabrics.data ?? []).filter((f) => (hidden ? !f.active : true) && words.every((w) => `${f.code} ${f.display_name} ${f.category?.name ?? ''} ${f.shade_code}`.toLowerCase().includes(w)))

  return (
    <>
      <div className="mb-4">
        <ChipRow>
          <Chip active={!show} onClick={() => onFilter({ show: undefined })}>
            Selling now
          </Chip>
          <Chip active={lowRolls} onClick={() => onFilter({ show: lowRolls ? undefined : 'low' })}>
            Rolls running low
          </Chip>
          <Chip active={hidden} onClick={() => onFilter({ show: hidden ? undefined : 'hidden' })}>
            No longer sold
          </Chip>
        </ChipRow>
      </div>

      {lowRolls ? (
        <>
          {rolls.error && <ErrorNotice problem={toProblem(rolls.error)} onRetry={() => rolls.refetch()} />}
          {rolls.isLoading && <Loading />}
          {rolls.data?.data.length === 0 && <p className="py-8 text-center text-[14px] text-ink-muted">No roll is running low.</p>}
          {!!rolls.data?.data.length && (
            <ListSection>
              {rolls.data.data.map((r) => (
                <LinkRow
                  key={r.id}
                  to="/stock/rolls/$rollId"
                  params={{ rollId: String(r.id) }}
                  search={(prev) => prev}
                  leading={<Swatch name={r.fabric?.colour?.name} />}
                  title={r.fabric?.display_name ?? r.tag}
                  subtitle={`Roll ${r.tag}${r.location ? ` · ${r.location}` : ''}`}
                  trailing={<span className="tabular text-[14px] font-semibold text-warn">{formatMetres(r.balance_cm)}</span>}
                  chevron={false}
                />
              ))}
            </ListSection>
          )}
        </>
      ) : (
        <>
          {fabrics.error && <ErrorNotice problem={toProblem(fabrics.error)} onRetry={() => fabrics.refetch()} />}
          {fabrics.isLoading && <Loading />}
          {fabrics.data && shown.length === 0 && <EmptyState title={fabrics.data.length ? 'No fabric matches' : 'No fabrics yet'}>{fabrics.data.length ? 'Try another word.' : 'Fabrics are added when the first roll is received.'}</EmptyState>}
          {shown.length > 0 && (
            <ListSection>
              {shown.map((f) => (
                <LinkRow
                  key={f.id}
                  to="/stock/fabrics/$fabricId"
                  params={{ fabricId: String(f.id) }}
                  search={(prev) => prev}
                  leading={<Swatch name={f.colour?.name} />}
                  title={<span className={cx(!f.active && 'text-ink-muted')}>{f.display_name}</span>}
                  subtitle={[f.code, f.category?.name, f.retail_price_cents_per_m != null ? `${formatKes(f.retail_price_cents_per_m)}/m` : null].filter(Boolean).join(' · ')}
                  trailing={
                    <span className="block text-right">
                      <span className="tabular block text-[14px] font-semibold text-plum">{formatMetres(f.balance_cm ?? 0)}</span>
                      <span className="block text-[12px] text-ink-muted">{f.rolls_in_stock ?? 0} {f.rolls_in_stock === 1 ? 'roll' : 'rolls'}</span>
                    </span>
                  }
                  chevron={false}
                />
              ))}
            </ListSection>
          )}
        </>
      )}
    </>
  )
}

function Supplies({ q, low, onFilter }: { q: string; low: boolean; onFilter: (s: Partial<StockSearch>) => void }) {
  const term = useDebounced(q.trim())
  const items = useQuery({
    queryKey: ['stock-items', { kind: 'supplies', q: term, low }],
    queryFn: () => api.stockItems({ kind: 'supplies', q: term || undefined, low: low ? 1 : undefined }),
    placeholderData: keepPreviousData,
  })
  return (
    <>
      <div className="mb-4">
        <ChipRow>
          <Chip active={!low} onClick={() => onFilter({ show: undefined })}>
            All
          </Chip>
          <Chip active={low} onClick={() => onFilter({ show: low ? undefined : 'low' })}>
            Running low
          </Chip>
        </ChipRow>
      </div>
      {items.error && <ErrorNotice problem={toProblem(items.error)} onRetry={() => items.refetch()} />}
      {items.isLoading && <Loading />}
      {items.data?.data.length === 0 && (
        <EmptyState title={q || low ? 'Nothing matches' : 'No supplies yet'}>{q || low ? 'Try another word.' : 'Record hangers, hooks, tape and lining so their levels are tracked too.'}</EmptyState>
      )}
      {!!items.data?.data.length && (
        <ListSection>
          {items.data.data.map((i) => (
            <ItemRow key={i.id} item={i} />
          ))}
        </ListSection>
      )}
    </>
  )
}
