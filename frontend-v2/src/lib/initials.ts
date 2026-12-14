/** "Mama Njeri" → MN; a shop code like "BS 60" → BS, not B6. */
export function initialsOf(name: string): string {
  const words = name.split(/\s+/).filter((w) => /\p{L}/u.test(w))
  if (words.length > 1) return words.slice(0, 2).map((w) => w[0]).join('').toUpperCase()
  return (words[0] ?? name.trim()).slice(0, 2).toUpperCase()
}
