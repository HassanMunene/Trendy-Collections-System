import { useState } from 'react'
import type { StockItem } from '../api/types'
import { Sheet } from '../layout/Sheet'
import { useProducts } from '../lib/useCatalogue'
import { formatKes, quantityLabel } from '../lib/units'
import { Swatch } from './Choice'
import { ButtonRow, ListSection } from './List'
import { SearchInput } from './SearchInput'
import { Loading } from './ui'

/** Choose one product. onlyOnShelf: counted products with some left; countedOnly: anything that is counted. */
export function ProductPicker({
  title = 'Which product?',
  exclude = [],
  onlyOnShelf = false,
  countedOnly = false,
  onPick,
  onClose,
}: {
  title?: string
  exclude?: number[]
  onlyOnShelf?: boolean
  countedOnly?: boolean
  onPick: (p: StockItem) => void
  onClose: () => void
}) {
  const products = useProducts()
  const [q, setQ] = useState('')
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = (products.data ?? []).filter(
    (p) =>
      (!onlyOnShelf || (p.tracks_stock && p.quantity > 0)) &&
      (!countedOnly || p.tracks_stock) &&
      !exclude.includes(p.id) &&
      words.every((w) => p.name.toLowerCase().includes(w)),
  )
  return (
    <Sheet onClose={onClose} title={title}>
      <div className="sticky top-0 z-10 -mx-5 bg-blush-100 px-5 pb-3">
        <SearchInput value={q} onChange={setQ} placeholder="Colour or type" aria-label="Search products" />
      </div>
      {products.isLoading && <Loading />}
      {products.data && shown.length === 0 && <p className="py-6 text-center text-[14px] text-ink-muted">No product matches.</p>}
      {shown.length > 0 && (
        <ListSection>
          {shown.map((p) => (
            <ButtonRow
              key={p.id}
              onClick={() => onPick(p)}
              leading={<Swatch name={p.colour?.name} />}
              title={p.name}
              subtitle={p.price_cents !== null ? `${formatKes(p.price_cents)} / ${p.unit}` : undefined}
              trailing={p.tracks_stock ? <span className="tabular text-[14px] font-semibold text-plum">{quantityLabel(p.quantity, p.unit)}</span> : undefined}
              chevron={false}
            />
          ))}
        </ListSection>
      )}
    </Sheet>
  )
}
