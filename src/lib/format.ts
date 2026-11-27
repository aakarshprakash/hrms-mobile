/** Dates, times and money in the formats the web app uses (Indian English). */

const pad = (n: number) => String(n).padStart(2, '0')

/** YYYY-MM-DD in the phone's local time zone. */
export function isoDate(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** "2026-10-28T00:00:00Z" or "2026-10-28" → a local Date at midnight of that calendar day. */
export function parseDay(value: string): Date {
  const [y, m, d] = value.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function formatDay(value: string | Date, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  const d = typeof value === 'string' ? parseDay(value) : value
  return d.toLocaleDateString('en-IN', opts)
}

export function formatTime(value: string | null | undefined) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value.slice(0, 5)
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
}

export function formatMinutes(mins: number | null | undefined) {
  if (!mins) return '—'
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return h ? `${h}h ${pad(m)}m` : `${m}m`
}

export function money(value: number | string | null | undefined, currency = 'INR') {
  const n = Number(value ?? 0)
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(n)
  } catch {
    return `₹${n.toLocaleString('en-IN')}`
  }
}

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export function monthLabel(month: number, year: number) {
  return `${MONTHS[month - 1]} ${year}`
}

export function greeting(d = new Date()) {
  const h = d.getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

export function relative(value: string) {
  const diff = (Date.now() - new Date(value).getTime()) / 1000
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`
  if (diff < 7 * 86400) return `${Math.floor(diff / 86400)} d ago`
  return formatDay(new Date(value))
}

export function days(n: number | string) {
  const v = Number(n)
  return `${v % 1 ? v.toFixed(1) : v} day${v === 1 ? '' : 's'}`
}

export function initials(name?: string | null) {
  return (name ?? '?').split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase()
}

/** Names imported in capitals (LIJIN T) read as Lijin T; mixed-case names are left alone. */
export function titleCase(s: string | null | undefined) {
  if (!s) return ''
  return s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s.'-])(\p{L})/gu, (_m, sep: string, c: string) => sep + c.toUpperCase()) : s
}

export function employeeName(e?: { first_name: string; last_name?: string | null } | null) {
  return e ? titleCase(`${e.first_name} ${e.last_name ?? ''}`.trim()) : ''
}
