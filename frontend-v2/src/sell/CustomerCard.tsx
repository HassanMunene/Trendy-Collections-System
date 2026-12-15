import { UserRound, Users, X } from 'lucide-react'
import { Avatar } from '../components/Avatar'
import { cx } from '../lib/cx'
import { formatKes } from '../lib/units'
import { basket, useBasket } from './basket'

/** Who is buying: a saved customer, or a walk-in with an optional name. */
export function CustomerCard({ onPick }: { onPick: () => void }) {
  const { customer, walkInName } = useBasket()

  if (customer) {
    return (
      <section className="flex items-center gap-2.5 rounded-xl border border-rose/30 bg-white py-1 pr-0.5 pl-2.5">
        <Avatar name={customer.name} size={36} />
        <button type="button" onClick={onPick} className="min-w-0 flex-1 py-1 text-left">
          <span className="block truncate text-[15px] leading-snug font-semibold text-plum">
            {customer.name}
            {customer.stall && <span className="font-normal text-ink-muted"> · {customer.stall}</span>}
          </span>
          <span className={cx('block text-[12.5px] leading-snug', customer.owed_cents > 0 ? 'font-semibold text-warn' : 'text-ink-muted')}>
            {customer.owed_cents > 0 ? `Already owes ${formatKes(customer.owed_cents)}` : 'Saved customer'}
          </span>
        </button>
        <button type="button" onClick={() => basket.setCustomer(null)} aria-label="Back to walk-in" className="grid size-10 shrink-0 place-items-center rounded-full text-ink-muted active:bg-blush-200">
          <X className="size-5" />
        </button>
      </section>
    )
  }

  return (
    <section className="flex items-center gap-0.5 rounded-xl bg-white pr-1 focus-within:ring-2 focus-within:ring-rose">
      <UserRound className="ml-3 size-[18px] shrink-0 text-ink-faint" aria-hidden />
      <input
        value={walkInName}
        onChange={(e) => basket.setWalkInName(e.target.value)}
        placeholder="Walk-in name (optional)"
        aria-label="Walk-in customer name"
        maxLength={80}
        autoCapitalize="words"
        size={1}
        className="min-h-12 w-0 min-w-0 flex-1 bg-transparent px-2 text-[15px] text-ink placeholder:text-ink-faint focus:outline-none"
      />
      <button type="button" onClick={onPick} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-[14px] font-semibold text-rose-dark active:bg-blush-100">
        <Users className="size-[18px]" aria-hidden />
        Saved
      </button>
    </section>
  )
}
