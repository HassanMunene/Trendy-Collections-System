import { Sheet } from '../layout/Sheet'
import { cx } from '../lib/cx'

/** Pick one option from a short list, or "all". Used for the category and the fabric type filters on Sell. */
export function PickSheet({
  title,
  description,
  allLabel,
  options,
  value,
  onPick,
  onClose,
}: {
  title: string
  description?: string
  allLabel: string
  options: { id: number | null; name: string }[]
  value: number | null
  onPick: (id: number | null) => void
  onClose: () => void
}) {
  const all: { id: number | null; name: string }[] = [{ id: null, name: allLabel }, ...options]

  return (
    <Sheet onClose={onClose} title={title} description={description}>
      <div role="group" aria-label={title} className="grid grid-cols-2 gap-2">
        {all.map((c) => {
          const on = c.id === value
          return (
            <button
              key={c.id ?? 'all'}
              type="button"
              aria-pressed={on}
              onClick={() => onPick(c.id)}
              className={cx(
                'min-h-13 rounded-2xl border px-3 py-2 text-center text-[15px] font-bold transition active:scale-[0.98]',
                on ? 'border-rose bg-rose text-white' : 'border-line bg-white text-plum active:bg-blush-100',
              )}
            >
              {c.name}
            </button>
          )
        })}
      </div>
    </Sheet>
  )
}
