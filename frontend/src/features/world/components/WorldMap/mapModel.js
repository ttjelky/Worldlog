/* Математика мапи без React. Світові координати — блоки (x — схід, z — південь),
   вигляд — { x, z, k }: що в центрі полотна і скільки пікселів займає один блок. */

export const CHUNK = 16
export const MIN_ZOOM = 1e-5
export const MAX_ZOOM = 12
const MAX_COORD = 30_000_000

export const clampCoord = (v) => Math.max(-MAX_COORD, Math.min(MAX_COORD, Math.round(v)))
const clampZoom = (k) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, k))

export const toScreen = (view, size, x, z) => ({
  x: (x - view.x) * view.k + size.w / 2,
  y: (z - view.z) * view.k + size.h / 2,
})

export const toWorld = (view, size, px, py) => ({
  x: (px - size.w / 2) / view.k + view.x,
  z: (py - size.h / 2) / view.k + view.z,
})

/** Масштабує так, щоб блок під точкою полотна лишився на місці. */
export function zoomAt(view, size, factor, px, py) {
  const k = clampZoom(view.k * factor)
  const { x, z } = toWorld(view, size, px, py)
  return { k, x: x - (px - size.w / 2) / k, z: z - (py - size.h / 2) / k }
}

/** Вигляд, у якому точка стоїть посередині вільної від панелей частини полотна. */
export function centerOn(x, z, k, insets) {
  return {
    k,
    x: x - (insets.left - insets.right) / 2 / k,
    z: z - (insets.top - insets.bottom) / 2 / k,
  }
}

export function fitPoints(points, size, insets, maxZoom = 1.5) {
  if (points.length === 0) return centerOn(0, 0, 0.5, insets)
  const xs = points.map((p) => p.x)
  const zs = points.map((p) => p.z)
  const [minX, maxX] = [Math.min(...xs), Math.max(...xs)]
  const [minZ, maxZ] = [Math.min(...zs), Math.max(...zs)]
  const freeW = Math.max(80, size.w - insets.left - insets.right - 100)
  const freeH = Math.max(80, size.h - insets.top - insets.bottom - 100)
  // Одна точка чи дві поруч не мають роздуватись на весь екран
  const k = Math.min(freeW / Math.max(1, maxX - minX), freeH / Math.max(1, maxZ - minZ), maxZoom)
  return centerOn((minX + maxX) / 2, (minZ + maxZ) / 2, clampZoom(k), insets)
}

/** Проміжний кадр переходу. Масштаб росте рівномірно, а центр рухається слідом за ним. */
export function interpolateView(from, to, t) {
  const k = from.k * (to.k / from.k) ** t
  const share =
    Math.abs(to.k / from.k - 1) < 0.01 ? t : (1 / from.k - 1 / k) / (1 / from.k - 1 / to.k)
  return { k, x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share }
}

/* ---------- Сітка ---------- */

/** Найдрібніший «круглий» крок (1, 2, 5 × 10ⁿ), за якого лінії не ближчі за minPx. */
export function gridStep(k, minPx = 90) {
  const raw = minPx / k
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].find((m) => m * power >= raw) * power
  return Math.max(1, Math.round(step))
}

export function gridLines(center, k, length, step) {
  const from = center - length / 2 / k
  const first = Math.ceil(from / step)
  const last = Math.floor((center + length / 2 / k) / step)
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => {
    // «|| 0» прибирає мінус нуль
    const value = (first + i) * step || 0
    return { value, at: (value - from) * k }
  })
}

/* ---------- Групи й підписи ---------- */

/**
 * Збирає в групи точки, ближчі за distance пікселів. Залежить лише від масштабу,
 * тож під час руху мапи групи не перескакують. Точки з solo групувати не можна.
 */
export function clusterItems(items, k, distance = 34) {
  const reach = distance / k
  const groups = []
  items.forEach((item) => {
    const near =
      !item.solo && groups.find((g) => !g.solo && Math.hypot(g.x - item.x, g.z - item.z) < reach)
    if (near) {
      near.items.push(item)
      const n = near.items.length
      near.x += (item.x - near.x) / n
      near.z += (item.z - near.z) / n
    } else {
      groups.push({ x: item.x, z: item.z, solo: Boolean(item.solo), items: [item] })
    }
  })
  return groups.map((g) => ({ ...g, key: g.items.map((i) => i.key).join(' ') }))
}

const overlaps = (a, b) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top

/**
 * Які підписи вміщаються, не налізаючи на інші підписи й позначки. Важливіші йдуть першими.
 * shapes — назви доріг і земель: відсуваються вгору чи вниз на вільне місце, а як його немає, зникають.
 */
export function placeLabels(items, k, shapes = []) {
  const taken = items.map(({ x, z, key }) => ({
    key,
    left: x * k - 17,
    right: x * k + 17,
    top: z * k - 17,
    bottom: z * k + 17,
  }))
  const shown = new Set()
  items.forEach(({ key, x, z, label, forced }) => {
    if (!label) return
    const half = Math.min(label.length, 26) * 3.7 + 4
    const box = {
      key,
      left: x * k - half,
      right: x * k + half,
      top: z * k + 18,
      bottom: z * k + 36,
    }
    if (!forced && taken.some((other) => other.key !== key && overlaps(box, other))) return
    taken.push(box)
    shown.add(key)
  })
  const offsets = new Map()
  shapes.forEach(({ id, x, z, label }) => {
    const half = Math.min(label.length, 26) * 5 + 6
    const boxAt = (dy) => ({
      left: x * k - half,
      right: x * k + half,
      top: z * k + dy - 12,
      bottom: z * k + dy + 12,
    })
    const dy = [0, 30, -30, 60, -60].find((d) => !taken.some((o) => overlaps(boxAt(d), o)))
    if (dy === undefined) return
    taken.push(boxAt(dy))
    offsets.set(id, dy)
  })
  return { shown, offsets }
}

export const shorten = (text, max = 26) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text

/* ---------- Досліджена земля ---------- */

const EXPLORED_CHUNKS = 8
const ROAD_CHUNKS = 3
// Дорогу на пів світу не розкладаємо на чанки: це мільйони клітинок
const MAX_ROAD_BLOCKS = 60_000

/** Горизонтальні смуги чанків одним шляхом: у сотні разів менше фігур, ніж клітинок. */
function runsPath(cells) {
  const rows = new Map()
  cells.forEach(([cx, cz]) => {
    if (!rows.has(cz)) rows.set(cz, [])
    rows.get(cz).push(cx)
  })
  let path = ''
  rows.forEach((row, cz) => {
    row.sort((a, b) => a - b)
    for (let i = 0; i < row.length;) {
      let end = i + 1
      while (end < row.length && row[end] === row[end - 1] + 1) end += 1
      path += `M${row[i]} ${cz}h${end - i}v1h${i - end}z`
      i = end
    }
  })
  return path
}

// Стала «випадковість» чанка: крапинки лишаються на місці між перемальовуваннями
const speckled = (cx, cz) => {
  const n = Math.sin(cx * 127.1 + cz * 311.7) * 43758.5453
  return n - Math.floor(n) < 0.16
}

/**
 * Чанки довкола відомих місць, як їх бачить гравець із дальністю 8 чанків.
 * Кожен чанк бере тон найближчого місця. Шляхи — у чанках.
 */
export function exploredLand(places, roads) {
  const sources = places.map((p) => ({ x: p.x, z: p.z, tone: p.tone, r: EXPLORED_CHUNKS }))
  roads.forEach(({ points, tone }) => {
    if (pathLength(points) > MAX_ROAD_BLOCKS) return
    points.slice(1).forEach(([x2, z2], i) => {
      const [x1, z1] = points[i]
      const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / (CHUNK * 2)))
      for (let s = 0; s <= steps; s += 1) {
        const t = s / steps
        sources.push({ x: x1 + (x2 - x1) * t, z: z1 + (z2 - z1) * t, tone, r: ROAD_CHUNKS })
      }
    })
  })

  const land = new Map()
  const shore = new Map()
  sources.forEach(({ x, z, tone, r }) => {
    const cx = Math.floor(x / CHUNK)
    const cz = Math.floor(z / CHUNK)
    for (let dx = -r - 1; dx <= r + 1; dx += 1) {
      for (let dz = -r - 1; dz <= r + 1; dz += 1) {
        const d = Math.hypot(dx, dz)
        if (d > r + 1.3) continue
        const cell = [cx + dx, cz + dz]
        const key = `${cell[0]} ${cell[1]}`
        shore.set(key, cell)
        // Рівень 0 у центрі, 1 на краю: дорога поступається землям сусіднього місця
        const level = d / r
        if (d <= r + 0.3 && level < (land.get(key)?.level ?? Infinity)) {
          land.set(key, { cell, tone, level })
        }
      }
    }
  })

  const tones = new Map()
  const specks = []
  land.forEach(({ cell, tone }) => {
    if (!tones.has(tone)) tones.set(tone, [])
    tones.get(tone).push(cell)
    if (speckled(...cell)) specks.push(cell)
  })
  return {
    chunks: land.size,
    shore: runsPath([...shore.values()]),
    specks: runsPath(specks),
    tones: [...tones].map(([tone, cells]) => ({ tone, path: runsPath(cells) })),
  }
}

/* ---------- Відстані ---------- */

export function pathLength(points) {
  return points
    .slice(1)
    .reduce((sum, [x, z], i) => sum + Math.hypot(x - points[i][0], z - points[i][1]), 0)
}

export function polygonArea(points) {
  const doubled = points.reduce((sum, [x, z], i) => {
    const [nx, nz] = points[(i + 1) % points.length]
    return sum + x * nz - nx * z
  }, 0)
  return Math.abs(doubled) / 2
}

export function shapeCenter(points) {
  const [sx, sz] = points.reduce(([ax, az], [x, z]) => [ax + x, az + z], [0, 0])
  return { x: sx / points.length, z: sz / points.length }
}

/** Середина ламаної за довжиною: там стоїть назва дороги. */
export function pathMiddle(points) {
  let left = pathLength(points) / 2
  for (let i = 1; i < points.length; i += 1) {
    const [x1, z1] = points[i - 1]
    const [x2, z2] = points[i]
    const length = Math.hypot(x2 - x1, z2 - z1)
    if (length >= left && length > 0) {
      const t = left / length
      return { x: x1 + (x2 - x1) * t, z: z1 + (z2 - z1) * t }
    }
    left -= length
  }
  return { x: points[0][0], z: points[0][1] }
}

const DIRECTIONS = [
  'схід',
  'південний схід',
  'південь',
  'південний захід',
  'захід',
  'північний захід',
  'північ',
  'північний схід',
]

/** У Minecraft північ — це менші Z. */
export function directionTo(from, to) {
  const angle = Math.atan2(to.z - from.z, to.x - from.x)
  return DIRECTIONS[(Math.round(angle / (Math.PI / 4)) + 8) % 8]
}

export function nearestTo(point, places, count = 4) {
  return places
    .map((place) => ({ place, distance: Math.hypot(place.x - point.x, place.z - point.z) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, count)
}

export const formatNumber = (n) => Math.round(n).toLocaleString('uk-UA')

// Блоків за секунду: біг і політ на елітрах із феєрверками
const SPRINT = 5.6
const ELYTRA = 30

export function formatDuration(seconds) {
  const s = Math.max(1, Math.round(seconds))
  if (s < 60) return `${s} с`
  const minutes = Math.round(s / 60)
  if (minutes < 60) return `${minutes} хв`
  return `${Math.floor(minutes / 60)} год${minutes % 60 ? ` ${minutes % 60} хв` : ''}`
}

/** Скільки йти цей шлях. Незер скорочує дорогу звичайним світом увосьмеро. */
export function travelTimes(blocks, dimension) {
  return [
    ['Бігом', formatDuration(blocks / SPRINT)],
    ['На елітрах', formatDuration(blocks / ELYTRA)],
    ...(dimension === 'overworld'
      ? [['Бігом через Незер', formatDuration(blocks / 8 / SPRINT)]]
      : []),
  ]
}

/* ---------- Незер ---------- */

export const portalDimension = (dimension) =>
  ({ overworld: 'nether', nether: 'overworld' })[dimension] ?? null

export function portalPoint(point, dimension) {
  if (dimension === 'overworld') {
    return { x: Math.floor(point.x / 8), z: Math.floor(point.z / 8) }
  }
  if (dimension === 'nether') return { x: point.x * 8, z: point.z * 8 }
  return null
}

/* ---------- Пошук ---------- */

/** «120 -340» або «120 64 -340» з пошуку. Повний рядок F3+C розбирає parseMinecraftCoords. */
export function parseFlatCoords(text) {
  const match = text.trim().match(/^(-?\d+)[\s,;/]+(-?\d+)$/)
  if (!match) return null
  return { x: clampCoord(Number(match[1])), z: clampCoord(Number(match[2])) }
}

// Подія за крок від локації належить їй, окрема позначка лише перекрила б цю
const SAME_PLACE = 24

/** Розкладає події з координатами: ті, що сталися в локаціях, і решта. */
export function splitEvents(events, locations) {
  const atLocation = new Map()
  const loose = []
  events.forEach((event) => {
    const [near] = nearestTo(event, locations, 1)
    if (near && near.distance <= SAME_PLACE) {
      atLocation.set(near.place.id, [...(atLocation.get(near.place.id) || []), event])
    } else {
      loose.push(event)
    }
  })
  return { atLocation, loose }
}
