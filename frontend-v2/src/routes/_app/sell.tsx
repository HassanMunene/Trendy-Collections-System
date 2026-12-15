import { createFileRoute } from '@tanstack/react-router'
import { ChevronDown } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toProblem } from '../../api/client'
import type { Roll, Sale, StockItem } from '../../api/types'
import { Chip, ChipRow } from '../../components/Choice'
import { CustomerPicker } from '../../components/CustomerPicker'
import { ListSection } from '../../components/List'
import { SearchInput } from '../../components/SearchInput'
import { Button, EmptyState, ErrorNotice, Loading } from '../../components/ui'
import { Screen } from '../../layout/Screen'
import { Sheet } from '../../layout/Sheet'
import { useWide } from '../../layout/useWide'
import { useProductCategories, useProducts, useRolls } from '../../lib/useCatalogue'
import { formatKes, plural } from '../../lib/units'
import { basket, basketTotal, metresInBasket, quantitiesInBasket, rollTitle, useBasket, type BasketLine } from '../../sell/basket'
import { CheckoutSheet } from '../../sell/CheckoutSheet'
import { CustomerCard } from '../../sell/CustomerCard'
import { FabricLineSheet, ProductLineSheet } from '../../sell/LineSheets'
import { PickSheet } from '../../sell/PickSheet'
import { ProductRow } from '../../sell/ProductRow'
import { RollRow } from '../../sell/RollRow'
import { SaleCounter } from '../../sell/SaleCounter'
import { SaleDoneSheet } from '../../sell/SaleDoneSheet'

export const Route = createFileRoute('/_app/sell')({ component: Sell })

type Editing = { kind: 'product'; product: StockItem; line?: BasketLine } | { kind: 'fabric'; roll: Roll; line?: BasketLine } | null

/**
 * The counter: one customer's basket, prices agreed line by line, then payment.
 * Phone: one screen, then the Review sale sheet. Laptop: the products on the left,
 * the sale and its payment on the right.
 */
function Sell() {
  const wide = useWide()
  const products = useProducts()
  const categories = useProductCategories()
  const sale = useBasket()
  const [categoryId, setCategoryId] = useState<number | 'fabric' | null>(null)
  const [materialTypeId, setMaterialTypeId] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const rolls = useRolls()
  const [editing, setEditing] = useState<Editing>(null)
  const [pickingCustomer, setPickingCustomer] = useState(false)
  const [pickingCategory, setPickingCategory] = useState(false)
  const [pickingType, setPickingType] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [checkout, setCheckout] = useState(false)
  const [recorded, setRecorded] = useState<Sale | null>(null)

  const total = basketTotal(sale.lines)
  const inBasket = useMemo(() => quantitiesInBasket(sale.lines), [sale.lines])
  const inBasketCm = useMemo(() => metresInBasket(sale.lines), [sale.lines])
  // Fabric by the metre shares the list with products: same chips, same search, same ＋.
  const fabricsOnly = categoryId === 'fabric'
  const showProducts = !fabricsOnly
  const showRolls = fabricsOnly || categoryId === null
  const visible = useMemo(() => {
    if (fabricsOnly) return []
    const words = search.toLowerCase().split(/\s+/).filter(Boolean)
    return (products.data ?? []).filter((p) => (categoryId === null || p.category?.id === categoryId) && words.every((w) => p.name.toLowerCase().includes(w)))
  }, [products.data, categoryId, search, fabricsOnly])
  // Fabric types come from the rolls in stock, so only useful choices appear.
  const fabricTypes = useMemo(() => {
    const m = new Map<number, string>()
    for (const r of rolls.data ?? []) {
      const t = r.fabric?.material_type
      if (t && r.balance_cm > 0) m.set(t.id, t.name)
    }
    return [...m].map(([id, name]) => ({ id, name }))
  }, [rolls.data])
  const typeName = materialTypeId === null ? undefined : fabricTypes.find((t) => t.id === materialTypeId)?.name
  const visibleRolls = useMemo(() => {
    if (!showRolls) return []
    const words = search.toLowerCase().split(/\s+/).filter(Boolean)
    return (rolls.data ?? []).filter((r) => {
      if (r.balance_cm <= 0) return false
      if (materialTypeId !== null && r.fabric?.material_type?.id !== materialTypeId) return false
      const f = r.fabric
      const text = [rollTitle(r), r.tag, r.dye_lot, f?.code, f?.design, f?.display_name, f?.colour?.name, f?.material_type?.name, f?.texture?.name, f?.category?.name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return words.every((w) => text.includes(w))
    })
  }, [rolls.data, search, showRolls, materialTypeId])
  const hasRolls = (rolls.data ?? []).some((r) => r.balance_cm > 0)

  const pickCustomer = () => setPickingCustomer(true)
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
  // The "+" adds one at the asking price. With no asking price, open the sheet to type it.
  const addOne = (p: StockItem) => {
    if (p.price_cents === null) setEditing({ kind: 'product', product: p })
    else basket.addOne(p)
  }
  const onRecorded = (s: Sale) => {
    basket.clear()
    setCheckout(false)
    setRecorded(s)
  }

  const items = sale.lines.length
  const categoryName = typeof categoryId === 'number' ? categories.data?.find((c) => c.id === categoryId)?.name : undefined
  const sectionTitle = categoryId === null ? 'Products' : categoryName

  const list = (
    <Screen
      title="Sell"
      subtitle={items ? `${plural(items, 'item')} in this sale` : 'New sale'}
      actions={
        items > 0 ? (
          <Button variant="ghost" className="min-h-11 px-3 text-[15px]" onClick={() => setClearing(true)}>
            Clear
          </Button>
        ) : undefined
      }
      toolbar={
        <div className="flex flex-col gap-2">
          <SearchInput value={search} onChange={setSearch} placeholder="Search colour or type" aria-label="Search products and fabric" />
          <div className="relative">
            <ChipRow>
              <Chip
                compact
                active={categoryId === null}
                onClick={() => {
                  setCategoryId(null)
                  setMaterialTypeId(null)
                }}
              >
                All
              </Chip>
              <Chip
                compact
                active={fabricsOnly}
                onClick={() => {
                  if (!fabricsOnly) setMaterialTypeId(null)
                  setCategoryId('fabric')
                }}
              >
                Fabric by metre
              </Chip>
              {fabricsOnly ? (
                <Chip compact active={materialTypeId !== null} onClick={() => setPickingType(true)}>
                  {typeName ?? 'Fabric type'}
                  <ChevronDown className="ml-1 size-4 shrink-0" aria-hidden />
                </Chip>
              ) : (
                <Chip compact active={typeof categoryId === 'number'} onClick={() => setPickingCategory(true)}>
                  {categoryName ?? 'Category'}
                  <ChevronDown className="ml-1 size-4 shrink-0" aria-hidden />
                </Chip>
              )}
            </ChipRow>
            <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-linear-to-l from-white to-transparent" aria-hidden />
          </div>
        </div>
      }
      bottom={
        !wide && items > 0 ? (
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-semibold tracking-wide text-ink-muted uppercase">{plural(items, 'item')}</p>
              <p className="tabular truncate text-[24px] leading-tight font-bold text-plum">{formatKes(total)}</p>
            </div>
            <Button onClick={() => setCheckout(true)} className="shrink-0 px-6">
              Review sale
            </Button>
          </div>
        ) : undefined
      }
    >
      {!wide && (
        <div className="mb-4">
          <CustomerCard onPick={pickCustomer} />
        </div>
      )}

      {showProducts && products.error && <ErrorNotice problem={toProblem(products.error)} onRetry={() => products.refetch()} />}
      {showProducts && products.isLoading && <Loading />}
      {showProducts && products.data?.length === 0 && !hasRolls && <EmptyState title="Nothing to sell yet">Add the shop's curtains, sheers, cases and rods under Stock first.</EmptyState>}
      {showProducts && products.data && products.data.length > 0 && visible.length === 0 && visibleRolls.length === 0 && (
        <p className="py-8 text-center text-[14px] text-ink-muted">No products match. Try another word or category.</p>
      )}

      {visible.length > 0 && (
        <ListSection title={sectionTitle}>
          {visible.map((p) => (
            <ProductRow
              key={p.id}
              product={p}
              inBasket={inBasket.get(p.id) ?? 0}
              onOpen={() => setEditing({ kind: 'product', product: p })}
              onAdd={() => addOne(p)}
              onRemoveOne={() => basket.removeOne(p)}
            />
          ))}
        </ListSection>
      )}

      {showRolls && rolls.error && <ErrorNotice problem={toProblem(rolls.error)} onRetry={() => rolls.refetch()} />}
      {showRolls && rolls.isLoading && <Loading />}
      {fabricsOnly && rolls.data && visibleRolls.length === 0 && (
        <p className="py-8 text-center text-[14px] text-ink-muted">
          {!hasRolls ? 'No fabric rolls in stock.' : 'No rolls match. Try another word or type.'}
        </p>
      )}
      {visibleRolls.length > 0 && (
        <ListSection title="Fabric by the metre">
          {visibleRolls.map((r) => (
            <RollRow
              key={r.id}
              roll={r}
              inBasketCm={inBasketCm.get(r.id) ?? 0}
              onOpen={() => setEditing({ kind: 'fabric', roll: r })}
              onRemoveOne={() => basket.removeLastFabric(r)}
            />
          ))}
        </ListSection>
      )}
    </Screen>
  )

  const overlays = (
    <>
      {clearing && (
        <Sheet
          onClose={() => setClearing(false)}
          title="Clear this sale?"
          description="This removes all items and the customer."
          footer={
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={() => setClearing(false)}>
                Keep sale
              </Button>
              <Button
                variant="danger"
                className="flex-1"
                onClick={() => {
                  basket.clear()
                  setClearing(false)
                  setCheckout(false)
                  setEditing(null)
                }}
              >
                Clear sale
              </Button>
            </div>
          }
        >
          <p className="text-[15px] text-ink">
            {plural(items, 'item')} · <span className="tabular font-bold text-plum">{formatKes(total)}</span>
          </p>
        </Sheet>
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
          availableCm={editing.roll.balance_cm - (inBasketCm.get(editing.roll.id) ?? 0) + (editing.line?.kind === 'fabric' ? editing.line.lengthCm : 0)}
          onSave={save}
          onRemove={editing.line ? () => remove(editing.line!.key) : undefined}
          onClose={() => setEditing(null)}
        />
      )}
      {pickingCategory && (
        <PickSheet
          title="Pick a category"
          description="The list shows only this kind of product."
          allLabel="All products"
          options={categories.data ?? []}
          value={typeof categoryId === 'number' ? categoryId : null}
          onPick={(id) => {
            setCategoryId(id)
            setPickingCategory(false)
          }}
          onClose={() => setPickingCategory(false)}
        />
      )}
      {pickingType && (
        <PickSheet
          title="Pick a fabric type"
          description="The list shows only rolls of this fabric type."
          allLabel="All fabric"
          options={fabricTypes}
          value={materialTypeId}
          onPick={(id) => {
            setMaterialTypeId(id)
            setPickingType(false)
          }}
          onClose={() => setPickingType(false)}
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
    </>
  )

  if (wide) {
    return (
      <div className="grid h-full grid-cols-[minmax(24rem,42rem)_minmax(20rem,32rem)] justify-center">
        <div className="h-full min-h-0 overflow-y-auto">{list}</div>
        <div className="h-full min-h-0 border-l border-line-soft bg-blush-100">
          <SaleCounter sale={sale} onEdit={edit} onRemove={remove} onPickCustomer={pickCustomer} onRecorded={onRecorded} />
        </div>
        {overlays}
      </div>
    )
  }

  return (
    <>
      {list}
      {overlays}
      {checkout && <CheckoutSheet sale={sale} onEdit={edit} onRemove={remove} onPickCustomer={pickCustomer} onClose={() => setCheckout(false)} onRecorded={onRecorded} />}
    </>
  )
}
