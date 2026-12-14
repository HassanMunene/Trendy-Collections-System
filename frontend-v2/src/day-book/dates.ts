/** The shop's calendar day, in Nairobi, as 2026-12-14. */
export const todayInNairobi = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date())

/** The shop day (YYYY-MM-DD in Nairobi) a moment falls on. */
export const nairobiDate = (iso: string | null | undefined) => (iso ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date(iso)) : undefined)

export function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export const isDate = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)

const clock = new Intl.DateTimeFormat('en-KE', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Nairobi' })

/** "14:05" */
export const timeOfDay = (iso: string | null | undefined) => (iso ? clock.format(new Date(iso)) : '')

/** Labels the day: "Today", "Yesterday", or "Fri 12 Dec". */
export function dayLabel(date: string, today = todayInNairobi()): string {
  if (date === today) return 'Today'
  if (date === shiftDate(today, -1)) return 'Yesterday'
  return new Intl.DateTimeFormat('en-KE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`))
}
