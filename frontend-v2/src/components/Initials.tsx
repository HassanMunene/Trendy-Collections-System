import { initialsOf } from '../lib/initials'

/** A person's initials in a round tile, for the leading slot of a row. */
export function Initials({ name }: { name: string }) {
  const letters = initialsOf(name)
  return (
    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-blush-200 text-[15px] font-bold text-plum" aria-hidden>
      {letters}
    </span>
  )
}
