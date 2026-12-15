import { Minus, Plus } from 'lucide-react'
import type { Roll } from '../api/types'
import { cx } from '../lib/cx'
import { formatKes, formatMetres } from '../lib/units'
import { rollTitle } from './basket'
import { Swatch } from './ColourSwatch'

/**
 * One roll of fabric on the counter. It sits in the same list as products and works the same way:
 * tap the row or the rose button to cut a length and set the price. Rows already in the sale turn
 * pink and show − m +.
 */
export function RollRow({
  roll,
  inBasketCm,
  onOpen,
  onRemoveOne,
}: {
  roll: Roll
  /** Centimetres from this roll that are already in the sale. */
  inBasketCm: number
  onOpen: () => void
  /** Removes the last cut of this roll from the sale. */
  onRemoveOne: () => void
}) {
  const left = roll.balance_cm - inBasketCm
  const out = left <= 0
  const low = roll.is_low === true && !out
  const perMetre = roll.fabric?.retail_price_cents_per_m ?? null
  const used = inBasketCm > 0
  const title = rollTitle(roll)
  // "2.50" -> "2.5" so the stepper stays narrow on a phone.
  const metresText = formatMetres(inBasketCm, false).replace(/\.?0+$/, '')

  return (
    <div className={cx('flex items-center', used && 'bg-rose-soft/70')}>
      <button
        type="button"
        disabled={out}
        onClick={onOpen}
        className="flex min-h-17 min-w-0 flex-1 items-center gap-2.5 py-2.5 pl-3.5 text-left transition active:bg-blush-100 disabled:cursor-not-allowed"
      >
        <Swatch colour={roll.fabric?.colour?.name} fallback={roll.fabric?.display_name ?? roll.tag} />
        <span className={cx('min-w-0 flex-1', out && 'opacity-55')}>
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-[15px] leading-snug font-semibold text-plum">{title}</span>
            <span className="shrink-0 rounded-md bg-blush-100 px-1.5 py-0.5 text-[11px] leading-none font-semibold text-ink-muted">{roll.tag}</span>
          </span>
          <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[13px] whitespace-nowrap text-ink-muted">
            <span className={cx('tabular font-bold', out ? 'text-danger' : 'text-plum-700')}>
              {perMetre === null ? 'No price' : `${formatKes(perMetre)}/m`}
            </span>
            <span aria-hidden>·</span>
            <span className={cx('truncate', out && 'font-semibold text-danger', low && 'font-semibold text-warn')}>
              {out ? 'None left' : `${formatMetres(left)} left`}
            </span>
          </span>
        </span>
      </button>

      <div className="flex shrink-0 items-center pr-2.5 pl-1">
        {used ? (
          <span className="flex items-center gap-0.5 rounded-xl bg-white p-0.5 ring-1 ring-rose/30">
            <button
              type="button"
              onClick={onRemoveOne}
              aria-label={`Remove last cut from ${title}, roll ${roll.tag}`}
              className="grid size-8 place-items-center rounded-lg text-rose-dark transition active:bg-blush-200"
            >
              <Minus className="size-4" strokeWidth={3} />
            </button>
            <span className="tabular min-w-9 text-center text-[13px] font-bold text-plum" aria-label={`${formatMetres(inBasketCm)} of roll ${roll.tag} in this sale`}>
              {metresText} m
            </span>
            <button
              type="button"
              onClick={onOpen}
              disabled={out}
              aria-label={`Cut more from ${title}, roll ${roll.tag}`}
              className="grid size-8 place-items-center rounded-lg text-rose-dark transition active:bg-blush-200 disabled:opacity-30"
            >
              <Plus className="size-4" strokeWidth={3} />
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={onOpen}
            disabled={out}
            aria-label={`Cut ${title} from roll ${roll.tag}`}
            className="grid size-11 place-items-center rounded-full bg-rose text-white shadow-sm transition active:bg-rose-dark disabled:bg-blush-300"
          >
            <Plus className="size-5" strokeWidth={3} />
          </button>
        )}
      </div>
    </div>
  )
}
