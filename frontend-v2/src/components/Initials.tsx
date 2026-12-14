/** A person's initials in a round tile, for the leading slot of a row. */
export function Initials({ name }: { name: string }) {
  // "Mama Njeri" → MN; a shop code like "BS 60" → BS, not B6.
  const words = name.split(/\s+/).filter((w) => /\p{L}/u.test(w))
  const letters = (words.length > 1 ? words.slice(0, 2).map((w) => w[0]).join('') : (words[0] ?? name).slice(0, 2)).toUpperCase()
  return (
    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-blush-200 text-[15px] font-bold text-plum" aria-hidden>
      {letters}
    </span>
  )
}
