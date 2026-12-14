import { createFileRoute } from '@tanstack/react-router'
import { Package, Plus, Ruler, ShoppingBag, UserRound, Users, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toProblem } from '../../api/client'
import type { Roll, Sale, StockItem } from '../../api/types'
import { Avatar } from '../../components/Avatar'
import { Chip, ChipRow } from '../../components/Choice'
import { CustomerPicker } from '../../components/CustomerPicker'
import { ButtonRow, ListSection, RowIcon } from '../../components/List'
import { RollPicker } from '../../components/RollPicker'
import { SearchInput } from '../../components/SearchInput'
import { Button, EmptyState, ErrorNotice, Loading } from '../../components/ui'
import { Screen } from '../../layout/Screen'
import { cx } from '../../lib/cx'
import { useProductCategories, useProducts } from '../../lib/useCatalogue'
import { formatKes, plural } from '../../lib/units'
import { basket, basketTotal, productTitle, quantitiesInBasket, unitNote, useBasket, type BasketLine } from '../../sell/basket'
import { CheckoutSheet } from '../../sell/CheckoutSheet'
import { FabricLineSheet, ProductLineSheet } from '../../sell/LineSheets'
import { SaleDoneSheet } from '../../sell/SaleDoneSheet'

export const Route = createFileRoute('/_app/sell')({ component: Sell })

type Editing = { kind: 'product'; product: StockItem; line?: BasketLine } | { kind: 'fabric'; roll: Roll; line?: BasketLine } | null

/** The counter: one customer's basket, prices agreed line by line, then payment. A page of the sales book. */
function Sell() {
  const products = useProducts()
  const categories = useProductCategories()
  const sale = useBasket()
  const [categoryId, setCategoryId] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Editing>(null)
  const [pickingCustomer, setPickingCustomer] = useState(false)
  const [pickingRoll, setPickingRoll] = useState(false)
  const [checkout, setCheckout] = useState(false)
  const [recorded, setRecorded] = useState<Sale | null>(null)

  const total = basketTotal(sale.lines)
  const inBasket = useMemo(() => quantitiesInBasket(sale.lines), [sale.lines])
  const visible = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean)
    return (products.data ?? []).filter((p) => (categoryId === null || p.category?.id === categoryId) && words.every((w) => p.name.toLowerCase().includes(w)))
  }, [products.data, categoryId, search])

  const edit = (l: BasketLine) => setEditing(l.kind === 'product' ? { kind: 'product', product: l.product, line: l } : { kind: 'fabric', roll: l.roll, line: l })
  const save = (l: BasketLine) => {
    basket.saveLine(l)
    setEditing(null)
  }
  const remove = (key: string) => {
    basket.removeLine(key)
    setEditing(null)
    if (sale.lines.length <= 1) setCheckout(false)
  }

  const items = sale.lines.length

  return (
    <Screen
      title="Sell"
      subtitle={items ? `${plural(items, 'item')} in this sale` : 'New sale'}
      actions={
        items > 0 ? (
          <Button variant="ghost" className="min-h-11 px-3 text-[15px]" onClick={() => basket.clear()}>
            Clear
          </Button>
        ) : undefined
      }
      toolbar={
        <div className="grid gap-2.5">
          <SearchInput value={search} onChange={setSearch} placeholder="Search colour or type, e.g. grey blackout" aria-label="Search products" />
          <ChipRow>
            <Chip active={categoryId === null} onClick={() => setCategoryId(null)}>
              All
            </Chip>
            {categories.data?.map((c) => (
              <Chip key={c.id} active={categoryId === c.id} onClick={() => setCategoryId(c.id)}>
                {c.name}
              </Chip>
            ))}
          </ChipRow>
        </div>
      }
      bottom={
        items > 0 ? (
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[13px] text-ink-muted">{plural(items, 'item')}</p>
              <p className="tabular truncate text-[22px] leading-tight font-bold text-plum">{formatKes(total)}</p>
            </div>
            <Button onClick={() => setCheckout(true)} className="shrink-0 px-6">
              <ShoppingBag className="size-5" aria-hidden />
              Take payment
            </Button>
          </div>
        ) : undefined
      }
    >
      <CustomerCard onPick={() => setPickingCustomer(true)} />

      <ListSection>
        <ButtonRow
          onClick={() => setPickingRoll(true)}
          leading={
            <RowIcon tone="rose">
              <Ruler className="size-5" />
            </RowIcon>
          }
          title="Fabric by the metre"
          subtitle="Cut from a roll"
        />
      </ListSection>

      {products.error && <ErrorNotice problem={toProblem(products.error)} onRetry={() => products.refetch()} />}
      {products.isLoading && <Loading />}
      {products.data?.length === 0 && <EmptyState title="Nothing to sell yet">Add the shop's curtains, sheers, cases and rods under Stock first.</EmptyState>}
      {products.data && products.data.length > 0 && visible.length === 0 && <p className="py-8 text-center text-[14px] text-ink-muted">No products match. Try another word or category.</p>}

      {visible.length > 0 && (
        <ListSection title={categoryId === null ? 'Products' : categories.data?.find((c) => c.id === categoryId)?.name}>
          {visible.map((p) => {
            const n = inBasket.get(p.id) ?? 0
            const left = p.quantity - n
            const out = p.tracks_stock && left <= 0
            return (
              <ButtonRow
                key={p.id}
                disabled={out}
                onClick={() => setEditing({ kind: 'product', product: p })}
                muted={out}
                leading={
                  <RowIcon>
                    <Package className="size-5" />
                  </RowIcon>
                }
                title={productTitle(p)}
                subtitle={
                  <>
                    {categoryId === null && p.category && `${p.category.name} · `}
                    {p.price_cents === null ? 'No price set' : formatKes(p.price_cents)}
                    {' · '}
                    <span className={cx(out && 'font-semibold text-danger')}>{p.tracks_stock ? (out ? 'None left' : `${left} left`) : unitNote(p.unit)}</span>
                  </>
                }
                trailing={
                  n > 0 ? (
                    <span className="tabular grid size-9 place-items-center rounded-full bg-rose text-[14px] font-bold text-white" aria-label={`${n} in this sale`}>
                      {n}
                    </span>
                  ) : (
                    <span className="grid size-9 place-items-center rounded-full bg-blush-200 text-plum" aria-hidden>
                      <Plus className="size-5" />
                    </span>
                  )
                }
                chevron={false}
              />
            )
          })}
        </ListSection>
      )}

      {checkout && (
        <CheckoutSheet
          sale={sale}
          onEdit={edit}
          onRemove={remove}
          onPickCustomer={() => setPickingCustomer(true)}
          onClose={() => setCheckout(false)}
          onRecorded={(s) => {
            basket.clear()
            setCheckout(false)
            setRecorded(s)
          }}
        />
      )}
      {editing?.kind === 'product' && (
        <ProductLineSheet
          product={editing.product}
          line={editing.line?.kind === 'product' ? editing.line : undefined}
          available={editing.product.quantity - (inBasket.get(editing.product.id) ?? 0) + (editing.line?.kind === 'product' ? editing.line.quantity : 0)}
          customer={sale.customer}
          onSave={save}
          onRemove={editing.line ? () => remove(editing.line!.key) : undefined}
          onClose={() => setEditing(null)}
        />
      )}
      {editing?.kind === 'fabric' && (
        <FabricLineSheet
          roll={editing.roll}
          line={editing.line?.kind === 'fabric' ? editing.line : undefined}
          onSave={save}
          onRemove={editing.line ? () => remove(editing.line!.key) : undefined}
          onClose={() => setEditing(null)}
        />
      )}
      {pickingRoll && (
        <RollPicker
          onClose={() => setPickingRoll(false)}
          onPick={(roll) => {
            setPickingRoll(false)
            setEditing({ kind: 'fabric', roll })
          }}
        />
      )}
      {pickingCustomer && (
        <CustomerPicker
          onClose={() => setPickingCustomer(false)}
          onPick={(c) => {
            basket.setCustomer(c)
            setPickingCustomer(false)
          }}
        />
      )}
      {recorded && <SaleDoneSheet sale={recorded} onClose={() => setRecorded(null)} />}
    </Screen>
  )
}

/** Who is buying: a saved customer, or a walk-in with an optional name. */
function CustomerCard({ onPick }: { onPick: () => void }) {
  const { customer, walkInName } = useBasket()

  if (customer) {
    return (
      <section className="mb-5 flex items-center gap-3 rounded-2xl border border-rose/40 bg-white py-2 pr-1 pl-3">
        <Avatar name={customer.name} size={44} />
        <button type="button" onClick={onPick} className="min-w-0 flex-1 py-1 text-left">
          <span className="block truncate text-[16px] font-semibold text-plum">
            {customer.name}
            {customer.stall && <span className="font-normal text-ink-muted"> · {customer.stall}</span>}
          </span>
          <span className={cx('block text-[13px]', customer.owed_cents > 0 ? 'font-semibold text-warn' : 'text-ink-muted')}>
            {customer.owed_cents > 0 ? `Already owes ${formatKes(customer.owed_cents)}` : 'Saved customer'}
          </span>
        </button>
        <button type="button" onClick={() => basket.setCustomer(null)} aria-label="Back to walk-in" className="grid size-11 shrink-0 place-items-center rounded-full text-ink-muted active:bg-blush-200">
          <X className="size-5" />
        </button>
      </section>
    )
  }

  return (
    <section className="mb-5 flex items-center gap-1 rounded-2xl bg-white pr-1 focus-within:ring-2 focus-within:ring-rose">
      <UserRound className="ml-4 size-5 shrink-0 text-ink-muted" aria-hidden />
      <input
        value={walkInName}
        onChange={(e) => basket.setWalkInName(e.target.value)}
        placeholder="Walk-in customer (name optional)"
        aria-label="Walk-in customer name"
        maxLength={80}
        autoCapitalize="words"
        className="min-h-14 min-w-0 flex-1 bg-transparent px-2 text-[16px] text-ink placeholder:text-ink-faint focus:outline-none"
      />
      <button type="button" onClick={onPick} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl px-3 text-[14px] font-semibold text-rose-dark active:bg-blush-100">
        <Users className="size-5" aria-hidden />
        Saved
      </button>
    </section>
  )
}
