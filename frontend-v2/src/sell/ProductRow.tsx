import { Minus, Plus } from 'lucide-react'
import type { StockItem } from '../api/types'
import { cx } from '../lib/cx'
import { formatKes, quantityLabel } from '../lib/units'
import { unitNote } from './basket'
import { Swatch } from './ColourSwatch'

/**
 * One product on the counter. Tap the name to set the quantity and agreed price; tap the rose
 * button to add one at the asking price. Rows already in the sale turn pink and show − n +.
 */
export function ProductRow({
  product,
  inBasket,
  onOpen,
  onAdd,
  onRemoveOne,
}: {
  product: StockItem
  inBasket: number
  onOpen: () => void
  onAdd: () => void
  onRemoveOne: () => void
}) {
  const left = product.quantity - inBasket
  const out = product.tracks_stock && left <= 0
  const low = product.tracks_stock && !out && (product.reorder_level ?? 0) > 0 && left <= (product.reorder_level ?? 0)
  const stockText = !product.tracks_stock ? unitNote(product.unit) : out ? 'None left' : `${quantityLabel(left, product.unit)} left`

  return (
    <div className={cx('flex items-center', inBasket > 0 && 'bg-rose-soft/70')}>
      <button
        type="button"
        disabled={out}
        onClick={onOpen}
        className="flex min-h-17 min-w-0 flex-1 items-center gap-2.5 py-2.5 pl-3.5 text-left transition active:bg-blush-100 disabled:cursor-not-allowed"
      >
        <Swatch colour={product.colour?.name} fallback={product.category?.name ?? product.name} />
        <span className={cx('min-w-0 flex-1', out && 'opacity-55')}>
          <span className="block truncate text-[15px] leading-snug font-semibold text-plum">{product.name}</span>
          <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[13px] whitespace-nowrap text-ink-muted">
            <span className={cx('tabular font-bold', out ? 'text-danger' : 'text-plum-700')}>
              {product.price_cents === null ? 'No price' : formatKes(product.price_cents)}
            </span>
            <span aria-hidden>·</span>
            <span className={cx('truncate', out && 'font-semibold text-danger', low && 'font-semibold text-warn')}>{stockText}</span>
          </span>
        </span>
      </button>

      <div className="flex shrink-0 items-center pr-2.5 pl-1">
        {inBasket > 0 ? (
          <span className="flex items-center gap-0.5 rounded-xl bg-white p-0.5 ring-1 ring-rose/30">
            <button
              type="button"
              onClick={onRemoveOne}
              aria-label={`One less ${product.name}`}
              className="grid size-8 place-items-center rounded-lg text-rose-dark transition active:bg-blush-200"
            >
              <Minus className="size-4" strokeWidth={3} />
            </button>
            <span className="tabular min-w-5 text-center text-[15px] font-bold text-plum" aria-label={`${inBasket} in this sale`}>
              {inBasket}
            </span>
            <button
              type="button"
              onClick={onAdd}
              disabled={out}
              aria-label={`One more ${product.name}`}
              className="grid size-8 place-items-center rounded-lg text-rose-dark transition active:bg-blush-200 disabled:opacity-30"
            >
              <Plus className="size-4" strokeWidth={3} />
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={onAdd}
            disabled={out}
            aria-label={`Add ${product.name} to sale`}
            className="grid size-11 place-items-center rounded-full bg-rose text-white shadow-sm transition active:bg-rose-dark disabled:bg-blush-300"
          >
            <Plus className="size-5" strokeWidth={3} />
          </button>
        )}
      </div>
    </div>
  )
}
