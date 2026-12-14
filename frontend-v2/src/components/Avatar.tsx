import { useState } from 'react'
import { cx } from '../lib/cx'
import { initialsOf } from '../lib/initials'

/** Profile photo with an initials fallback, so rows never jump while photos load. */
export function Avatar({ name, url, size = 40, className }: { name: string; url?: string | null; size?: number; className?: string }) {
  const initials = initialsOf(name)
  // A photo whose file is gone shows the initials instead of a broken image.
  const [failed, setFailed] = useState<string | null>(null)
  const showPhoto = url && failed !== url
  return (
    <span
      className={cx('relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-blush-300 font-bold text-plum', className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
    >
      {showPhoto ? <img src={url} alt="" className="size-full object-cover" onError={() => setFailed(url)} /> : <span aria-hidden>{initials || '?'}</span>}
      <span className="sr-only">{name}</span>
    </span>
  )
}
