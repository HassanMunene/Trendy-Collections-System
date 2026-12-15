import { Trash2 } from 'lucide-react'
import { formatKes, formatMetres, quantityLabel } from '../lib/units'
import { lineTitle, type BasketLine } from './basket'

/** The items in the sale with their agreed amounts, and the total. Tap a row to change it. */
export function SaleLines({
  lines,
  total,
  onEdit,
  onRemove,
}: {
  lines: BasketLine[]
  total: number
  onEdit: (l: BasketLine) => void
  onRemove: (key: string) => void
}) {
  return (
    <section className="overflow-hidden rounded-2xl bg-white">
      <ul className="divide-y divide-line-soft">
        {lines.map((l) => (
          <li key={l.key} className="flex items-center">
            <button type="button" onClick={() => onEdit(l)} className="flex min-h-15 min-w-0 flex-1 items-center gap-3 py-2.5 pl-4 text-left active:bg-blush-100">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold text-plum">{lineTitle(l)}</span>
                <span className="block text-[13px] text-ink-muted">
                  {l.kind === 'product' ? quantityLabel(l.quantity, l.product.unit) : `${formatMetres(l.lengthCm)} from roll ${l.roll.tag}`}
                </span>
              </span>
              <span className="tabular text-[15px] font-semibold">{formatKes(l.amountCents)}</span>
            </button>
            <button
              type="button"
              onClick={() => onRemove(l.key)}
              aria-label={`Remove ${lineTitle(l)}`}
              className="grid size-12 shrink-0 place-items-center text-ink-muted active:text-danger"
            >
              <Trash2 className="size-5" />
            </button>
          </li>
        ))}
      </ul>
      <div className="flex items-baseline justify-between border-t border-line-soft px-4 py-3">
        <span className="font-semibold text-ink-muted">Total</span>
        <span className="tabular text-[26px] leading-tight font-bold text-plum">{formatKes(total)}</span>
      </div>
    </section>
  )
}
