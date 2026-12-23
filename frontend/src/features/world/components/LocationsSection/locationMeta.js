import { stockLocationFor } from '../../../../shared/stockImages'
export const COORD_KEYS = ['x', 'y', 'z']

export const MAX_LOCATION_PHOTOS = 8

export const MAX_COORD = 30_000_000

export const MAX_NAME_LENGTH = 200

export const cleanLocationName = (value) =>
  String(value ?? '')
    .replace(/\s*\n+\s*/g, ' ')
    .trim()

export function validateCoordValue(raw) {
  if (raw === '' || raw === null || raw === undefined) return { valid: true, num: 0 }
  const str = String(raw).trim()
  if (str === '' || str === '-' || str === '+') return { valid: false, error: 'Введіть число' }
  const num = Number(str)
  if (!Number.isFinite(num)) return { valid: false, error: 'Некоректне число' }
  if (Math.abs(num) > MAX_COORD) {
    return { valid: false, error: 'Координата поза межами світу (±30 000 000)' }
  }
  return { valid: true, num: Math.round(num) }
}

export const locationStock = (cat, seed = '', dimension = 'overworld') =>
  stockLocationFor(cat, seed, dimension)

export const locationCover = (l) =>
  l.screenshots?.[0]?.image || locationStock(l.category, l.id, l.dimension || 'overworld')

export const empty = {
  name: '',
  description: '',
  x: 0,
  y: 64,
  z: 0,
  dimension: 'overworld',
  category: 'other',
}

export const toForm = (l) => ({
  name: l.name || '',
  description: l.description || '',
  x: l.x ?? 0,
  y: l.y ?? 0,
  z: l.z ?? 0,
  dimension: l.dimension || 'overworld',
  category: l.category || 'other',
})

export const isFormEqual = (a, b) =>
  String(a.name ?? '') === String(b.name ?? '') &&
  String(a.description ?? '') === String(b.description ?? '') &&
  String(a.x ?? '') === String(b.x ?? '') &&
  String(a.y ?? '') === String(b.y ?? '') &&
  String(a.z ?? '') === String(b.z ?? '') &&
  (a.dimension || 'overworld') === (b.dimension || 'overworld') &&
  (a.category || 'other') === (b.category || 'other')
