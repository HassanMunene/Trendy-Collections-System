/** Common shop colour words and how they look. The database keeps colour names only. */
const COLOUR_HEX: [string, string][] = [
  ['off white', '#f1ece0'],
  ['off-white', '#f1ece0'],
  ['light blue', '#9fc3e0'],
  ['light grey', '#c8c4c6'],
  ['light gray', '#c8c4c6'],
  ['light green', '#a9c9a4'],
  ['light pink', '#f1c3d1'],
  ['dark grey', '#5f5a5d'],
  ['dark gray', '#5f5a5d'],
  ['dark green', '#355c3a'],
  ['dark blue', '#2a3f6b'],
  ['sky blue', '#8bb8d9'],
  ['sky', '#8bb8d9'],
  ['navy', '#263a5e'],
  ['black', '#2b2528'],
  ['white', '#f8f5f4'],
  ['ivory', '#f5f0e3'],
  ['cream', '#f3ead8'],
  ['beige', '#e3d5bf'],
  ['khaki', '#b3a37a'],
  ['tan', '#c9a47c'],
  ['brown', '#7c5636'],
  ['chocolate', '#5a3a2a'],
  ['coffee', '#7a5a44'],
  ['grey', '#a9a3a6'],
  ['gray', '#a9a3a6'],
  ['silver', '#c9cbce'],
  ['gold', '#c9a35a'],
  ['mustard', '#c8a03c'],
  ['yellow', '#e6c54a'],
  ['orange', '#df8a3c'],
  ['peach', '#f0b79a'],
  ['copper', '#b56f4a'],
  ['red', '#b63a3a'],
  ['maroon', '#7a2b3a'],
  ['wine', '#6e2438'],
  ['pink', '#e7a4b8'],
  ['rose', '#d98ea3'],
  ['purple', '#7d5a9c'],
  ['lilac', '#c3aed6'],
  ['violet', '#8a6cb0'],
  ['blue', '#3f6ea8'],
  ['teal', '#2f7f7f'],
  ['turquoise', '#5fb8b2'],
  ['mint', '#a9d6c2'],
  ['green', '#4b7a4f'],
  ['olive', '#7c7a3f'],
  ['mauve', '#b392a8'],
  ['taupe', '#a89a8c'],
]

function colourHex(name: string): string | undefined {
  const key = name.toLowerCase()
  return COLOUR_HEX.find(([word]) => key.includes(word))?.[1]
}

/** A round swatch in the colour's look. Falls back to the first letter when the colour is unknown. */
export function Swatch({ colour, fallback }: { colour?: string | null; fallback: string }) {
  const name = colour?.trim() ?? ''
  const hex = name ? colourHex(name) : undefined
  if (hex) return <span className="size-9 shrink-0 rounded-full ring-1 ring-black/10 ring-inset" style={{ backgroundColor: hex }} aria-hidden />
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-blush-200 text-[14px] font-bold text-plum-700" aria-hidden>
      {(name || fallback).charAt(0).toUpperCase()}
    </span>
  )
}
