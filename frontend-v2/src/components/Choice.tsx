import { Minus, Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { cx } from '../lib/cx'

/** Big tap targets for one-of-a-few choices: how it was paid, what an expense was for. */
export function ChoiceGrid<K extends string>({
  options,
  value,
  onChange,
  label,
  columns = 2,
}: {
  options: { key: K; label: ReactNode; hint?: ReactNode }[]
  value: K | null
  onChange: (key: K) => void
  label: string
  columns?: 2 | 3
}) {
  return (
    <div role="group" aria-label={label} className={cx('grid gap-2', columns === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
      {options.map((o) => {
        const on = o.key === value
        return (
          <button
            key={o.key}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.key)}
            className={cx(
              'min-h-15 rounded-2xl border px-2 py-2 text-center transition active:scale-[0.98]',
              on ? 'border-rose bg-rose text-white' : 'border-line bg-white text-plum active:bg-blush-100',
            )}
          >
            <span className="block text-[15px] font-bold">{o.label}</span>
            {o.hint && <span className={cx('block text-[12px]', on ? 'text-white/85' : 'text-ink-muted')}>{o.hint}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** A filter chip: categories on Sell, what an expense was for. `compact` makes it shorter so more fit in one row. */
export function Chip({ active, onClick, compact = false, children }: { active: boolean; onClick: () => void; compact?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        'inline-flex shrink-0 items-center rounded-full border font-semibold whitespace-nowrap transition',
        compact ? 'min-h-9 px-3 text-[13px]' : 'min-h-10 px-4 text-[14px]',
        active ? 'border-rose bg-rose text-white' : 'border-line bg-white text-plum active:bg-blush-100',
      )}
    >
      {children}
    </button>
  )
}

/** A row of chips that scrolls sideways instead of wrapping. */
export function ChipRow({ children }: { children: ReactNode }) {
  return <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{children}</div>
}

/** − 3 + : whole numbers, with big buttons for thumbs. */
export function Stepper({ value, min, max, onChange, label }: { value: number; min: number; max?: number; onChange: (n: number) => void; label: string }) {
  const clamp = (n: number) => Math.max(min, Math.min(max ?? Infinity, n))
  return (
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      <button type="button" aria-label="One less" disabled={value <= min} onClick={() => onChange(clamp(value - 1))} className="grid size-13 place-items-center rounded-2xl bg-blush-200 text-plum active:bg-blush-300 disabled:opacity-40">
        <Minus className="size-5" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(clamp(Math.floor(Number(e.target.value) || min)))}
        onFocus={(e) => e.target.select()}
        aria-label={label}
        className="tabular min-h-13 w-24 rounded-2xl border border-line bg-white text-center text-[20px] font-bold text-ink focus:border-rose focus:outline-none"
      />
      <button type="button" aria-label="One more" disabled={max !== undefined && value >= max} onClick={() => onChange(clamp(value + 1))} className="grid size-13 place-items-center rounded-2xl bg-blush-200 text-plum active:bg-blush-300 disabled:opacity-40">
        <Plus className="size-5" />
      </button>
    </div>
  )
}

// Rough colour hints for common names; unknown names get a neutral dot.
const SWATCHES: Record<string, string> = {
  white: '#ffffff', cream: '#f3e9d2', ivory: '#fffbef', beige: '#e3d3b4', grey: '#9a9a9a', gray: '#9a9a9a',
  silver: '#c9c9cf', brown: '#7b5236', gold: '#c9a24a', maroon: '#6d1a2c', red: '#c0392b', pink: '#e79ab6',
  purple: '#7d4a8c', yellow: '#e8c547', orange: '#e08a3c', mustard: '#c9a227', peach: '#f2c4a5', lilac: '#c8a2c8', blue: '#3c6fb6', navy: '#1f2f56', green: '#4f8a55', black: '#1d1d1d', teal: '#2c8c8c',
}

/** A fabric's colour as a round tile, for the leading slot of a row. */
export function Swatch({ name, size = 44 }: { name?: string; size?: number }) {
  const key = name?.toLowerCase().split(/\s+/).find((w) => w in SWATCHES)
  return (
    <span
      aria-hidden
      className="inline-block shrink-0 rounded-full border border-black/10"
      style={{ width: size, height: size, background: key ? SWATCHES[key] : name ? '#d9cdd2' : '#e5dde1' }}
    />
  )
}

/** Two to four views of one screen, like iOS's segmented control. */
export function Segmented<K extends string>({ options, value, onChange, label }: { options: { key: K; label: ReactNode }[]; value: K; onChange: (key: K) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex rounded-2xl bg-blush-100 p-1">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="tab"
          aria-selected={o.key === value}
          onClick={() => onChange(o.key)}
          className={cx('min-h-10 flex-1 rounded-xl px-3 text-[15px] font-semibold transition', o.key === value ? 'bg-white text-plum shadow-sm' : 'text-ink-muted active:bg-blush-200')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
