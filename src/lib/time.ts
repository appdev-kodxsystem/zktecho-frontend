export const DAY = 1440
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const pad = (n: number) => String(n).padStart(2, '0')

/** Noon avoids any daylight-saving edge when stepping by day. */
export const toDate = (date: string) => new Date(`${date}T12:00:00`)
export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function addDays(date: string, n: number) {
  const d = toDate(date)
  d.setDate(d.getDate() + n)
  return toISO(d)
}

export const weekday = (date: string) => toDate(date).getDay()
export const monthOf = (date: string) => date.slice(0, 7)

export function addMonths(month: string, n: number) {
  const d = toDate(`${month}-01`)
  d.setMonth(d.getMonth() + n)
  return monthOf(toISO(d))
}

export function daysInMonth(month: string) {
  const [y, m] = month.split('-').map(Number)
  return new Date(y, m, 0).getDate()
}

export const datesOfMonth = (month: string) =>
  Array.from({ length: daysInMonth(month) }, (_, i) => `${month}-${pad(i + 1)}`)

export function clock(minutes: number) {
  const m = ((minutes % DAY) + DAY) % DAY
  const h = Math.floor(m / 60)
  return `${h % 12 || 12}:${pad(m % 60)} ${h < 12 ? 'AM' : 'PM'}`
}

export function duration(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (!h) return `${m} min`
  return m ? `${h} h ${m} min` : `${h} h`
}

const fmt = (date: string, o: Intl.DateTimeFormatOptions) => toDate(date).toLocaleDateString('en-GB', o)
export const longDate = (d: string) => fmt(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
export const shortDate = (d: string) => fmt(d, { day: 'numeric', month: 'short' })
export const mediumDate = (d: string) => fmt(d, { day: 'numeric', month: 'short', year: 'numeric' })
export const dayName = (d: string) => fmt(d, { weekday: 'short' })
export const monthName = (m: string) => fmt(`${m}-01`, { month: 'long', year: 'numeric' })

export const rupees = (n: number) => `Rs ${Math.round(n).toLocaleString('en-US')}`
