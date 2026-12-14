import { cx } from '../lib/cx'

/** Profile photo with an initials fallback, so rows never jump while photos load. */
export function Avatar({ name, url, size = 40, className }: { name: string; url?: string | null; size?: number; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
  return (
    <span
      className={cx('relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-blush-300 font-bold text-plum', className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
    >
      {url ? <img src={url} alt="" className="size-full object-cover" /> : <span aria-hidden>{initials || '?'}</span>}
      <span className="sr-only">{name}</span>
    </span>
  )
}
