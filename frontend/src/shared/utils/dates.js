const pad2 = (n) => String(n).padStart(2, '0')

export function toLocalISODate(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function todayLocal() {
  return toLocalISODate(new Date())
}

/** Дата через days днів від сьогодні; від'ємне число — у минулому. */
export function shiftedLocal(days) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return toLocalISODate(d)
}

export const tomorrowLocal = () => shiftedLocal(1)

export function isOverdueDate(iso) {
  if (!iso) return false
  return String(iso).slice(0, 10) < todayLocal()
}

export function parseLocalDate(iso) {
  if (!iso) return null
  const str = String(iso)
  const d = new Date(str.length === 10 ? `${str}T00:00:00` : str)
  return Number.isNaN(d.getTime()) ? null : d
}

export function formatLocalDate(iso, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!iso) return ''
  const str = String(iso)
  const d = parseLocalDate(str)
  return d ? d.toLocaleDateString('uk-UA', opts) : str
}

export function formatRelativeTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const diff = Date.now() - d.getTime()
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'щойно'
  if (min < 60) return `${min} хв тому`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h} год тому`
  return d.toLocaleDateString('uk-UA')
}
