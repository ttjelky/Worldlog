import { DEFAULT_CARDS } from './worldLayoutConfig'

export const SNAP_RATIOS = [0.25, 1 / 3, 0.4, 0.5, 0.6, 2 / 3, 0.75]

export const SNAP_THRESHOLD = 0.018

export function buildRowConfigsFromCards(cards) {
  const configs = {}
  cards.forEach((card) => {
    if (!configs[card.row]) {
      configs[card.row] = cards.filter((c) => c.row === card.row && !c.hidden).length
    }
  })
  return configs
}

export function defaultRowConfigs() {
  return buildRowConfigsFromCards(DEFAULT_CARDS)
}

export function migrateLegacyFlexes(saved) {
  if (saved?.weights && typeof saved.weights === 'object') return saved.weights
  // Старі збережені px-ширини (flexes) не переносимо напряму, щоб уникнути
  // спотворення на іншому екрані — повертаємось до чистих пропорцій.
  return {}
}

export function mergeWithDefaults(saved) {
  if (!saved?.cards) return null
  const defaultById = new Map(DEFAULT_CARDS.map((d) => [d.id, d]))
  const seen = new Set()
  const merged = []
  // Зберігаємо порядок карток користувача (інакше DnD скидався б після перезавантаження).
  for (const savedCard of saved.cards) {
    const def = defaultById.get(savedCard?.id)
    if (!def || seen.has(def.id)) continue
    seen.add(def.id)
    merged.push({
      ...def,
      ...savedCard,
      id: def.id,
      hidden: savedCard?.hidden ?? false,
    })
  }
  for (const def of DEFAULT_CARDS) {
    if (!seen.has(def.id)) {
      merged.push({ ...def, hidden: false })
    }
  }
  return {
    cards: merged,
    weights: migrateLegacyFlexes(saved),
    rowConfigs: saved.rowConfigs || null,
    rowHeights: saved.rowHeights || {},
  }
}

export function loadLayout(worldId) {
  try {
    const raw = localStorage.getItem(`world-layout-${worldId}`)
    if (raw) return JSON.parse(raw)
  } catch {
    return null
  }
  return null
}

export function saveLayout(worldId, data) {
  try {
    localStorage.setItem(`world-layout-${worldId}`, JSON.stringify(data))
  } catch {
    // ігноруємо quota/private-mode помилки localStorage
  }
}

export function initialLayout(worldId) {
  const saved = loadLayout(worldId)
  const merged = mergeWithDefaults(saved)
  return (
    merged || {
      cards: DEFAULT_CARDS.map((c) => ({ ...c, hidden: false })),
      weights: {},
      rowConfigs: null,
      rowHeights: {},
    }
  )
}

export function snapRatio(ratio) {
  for (const target of SNAP_RATIOS) {
    if (Math.abs(ratio - target) <= SNAP_THRESHOLD) return target
  }
  return ratio
}
