import { shiftDate } from '../day-book/dates'

/** Quick date ranges, as plain YYYY-MM-DD shop days. */
export function presets(today: string): { key: string; label: string; from: string; to: string }[] {
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7 // Monday = 0
  const thisMonth = `${today.slice(0, 7)}-01`
  const lastMonthEnd = shiftDate(thisMonth, -1)
  return [
    { key: 'today', label: 'Today', from: today, to: today },
    { key: 'week', label: 'This week', from: shiftDate(today, -weekday), to: today },
    { key: 'month', label: 'This month', from: thisMonth, to: today },
    { key: 'last-month', label: 'Last month', from: `${lastMonthEnd.slice(0, 7)}-01`, to: lastMonthEnd },
    { key: 'year', label: 'This year', from: `${today.slice(0, 4)}-01-01`, to: today },
  ]
}
