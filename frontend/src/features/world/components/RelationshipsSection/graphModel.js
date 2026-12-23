import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from 'd3-force'

export const ZOOM_MIN = 0.25
export const ZOOM_MAX = 2.5

const LABEL_LINE = 17
const TICKS = 260

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

/** Ребра без загублених вузлів і сусіди кожного вузла. */
export function buildModel(data) {
  const nodes = data?.nodes || []
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const edges = (data?.edges || []).filter((e) => byId.has(e.source) && byId.has(e.target))
  const links = new Map(nodes.map((node) => [node.id, []]))
  edges.forEach((edge) => {
    links.get(edge.source).push({ edge, id: edge.target, outgoing: true })
    links.get(edge.target).push({ edge, id: edge.source, outgoing: false })
  })
  return { nodes, edges, byId, links }
}

/** Чим більше звʼязків, тим більший вузол: головні герої світу видно одразу. */
export const nodeRadius = (degree) => 20 + Math.min(14, Math.sqrt(degree) * 4.5)

/**
 * Розставляє вузли. Збережені позиції не чіпає, а сторінки без звʼязків
 * складає рівними рядами під графом, щоб вони не розпорошувались між іншими.
 * tall — для телефона: граф витягується вниз, а не вшир.
 */
export function computeLayout({ nodes, edges, links }, saved, tall = false) {
  const positions = new Map()
  const linked = []
  const lonely = []
  nodes.forEach((node) => {
    const degree = links.get(node.id).length
    const pin = saved?.[String(node.id)]
    if (degree === 0) {
      if (pin) positions.set(node.id, { x: pin.x, y: pin.y })
      else lonely.push(node.id)
      return
    }
    linked.push({
      id: node.id,
      r: nodeRadius(degree),
      ...(pin && { x: pin.x, y: pin.y, fx: pin.x, fy: pin.y }),
    })
  })

  if (linked.length > 0) {
    forceSimulation(linked)
      .force(
        'link',
        forceLink(edges.map(({ source, target, label }) => ({ source, target, label })))
          .id((d) => d.id)
          // Довша лінія там, де на ній треба вмістити підпис
          .distance((l) => (l.label ? 140 : 100) + l.source.r + l.target.r)
          .strength(0.35),
      )
      .force('charge', forceManyBody().strength(-820).distanceMax(720))
      // Запас під підпис: він стоїть під вузлом і ширший за нього
      .force('collide', forceCollide((d) => d.r + 34).strength(0.9))
      // Коротший бік полотна стискаємо сильніше
      .force('x', forceX(0).strength(tall ? 0.13 : 0.045))
      .force('y', forceY(0).strength(tall ? 0.04 : 0.1))
      .stop()
      .tick(TICKS)
    linked.forEach((d) => positions.set(d.id, { x: d.x, y: d.y }))
  }

  if (lonely.length > 0) {
    const placed = [...positions.values()]
    const top = placed.length ? Math.max(...placed.map((p) => p.y)) + 130 : 0
    const middle = placed.length
      ? (Math.min(...placed.map((p) => p.x)) + Math.max(...placed.map((p) => p.x))) / 2
      : 0
    const columns = tall ? 3 : Math.max(Math.ceil(Math.sqrt(lonely.length * 3)), 4)
    lonely.forEach((id, i) => {
      const row = Math.floor(i / columns)
      const inRow = Math.min(columns, lonely.length - row * columns)
      positions.set(id, {
        x: middle + ((i % columns) - (inRow - 1) / 2) * 130,
        y: top + row * 104,
      })
    })
  }
  return positions
}

/** Вигляд, у якому всі вузли разом із підписами вміщаються в полотно. */
export function fitView(points, { w, h }, reserveBottom = 0) {
  const size = { w, h: h - reserveBottom }
  if (points.length === 0 || !size.w || !size.h) return { k: 1, tx: size.w / 2, ty: size.h / 2 }
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const left = Math.min(...xs) - 76
  const right = Math.max(...xs) + 76
  const top = Math.min(...ys) - 48
  const bottom = Math.max(...ys) + 78
  const k = clamp(Math.min(size.w / (right - left), size.h / (bottom - top)), ZOOM_MIN, 1.25)
  return {
    k,
    tx: size.w / 2 - ((left + right) / 2) * k,
    ty: size.h / 2 - ((top + bottom) / 2) * k,
  }
}

/** Масштаб навколо точки (px, py): вона лишається під курсором. */
export function zoomAt(view, factor, px, py) {
  const k = clamp(view.k * factor, ZOOM_MIN, ZOOM_MAX)
  const s = k / view.k
  return { k, tx: px - (px - view.tx) * s, ty: py - (py - view.ty) * s }
}

/** Дуга від краю до краю вузлів. Зустрічні звʼязки вигинаються в різні боки й не злипаються. */
export function edgeGeometry(a, b, ra, rb) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length = Math.hypot(dx, dy) || 1
  const bend = Math.min(34, length * 0.13)
  const cx = (a.x + b.x) / 2 - (dy / length) * bend
  const cy = (a.y + b.y) / 2 + (dx / length) * bend
  const towards = (from, gap) => {
    const d = Math.hypot(cx - from.x, cy - from.y) || 1
    return { x: from.x + ((cx - from.x) / d) * gap, y: from.y + ((cy - from.y) / d) * gap }
  }
  const start = towards(a, ra + 3)
  const end = towards(b, rb + 9)
  return {
    path: `M${start.x} ${start.y}Q${cx} ${cy} ${end.x} ${end.y}`,
    labelX: (start.x + 2 * cx + end.x) / 4,
    labelY: (start.y + 2 * cy + end.y) / 4,
  }
}

const cut = (text) =>
  text.length > LABEL_LINE ? `${text.slice(0, LABEL_LINE - 1).trimEnd()}…` : text

/** Підпис вузла: не більше двох рядків, переносимо по словах. */
export function labelLines(title) {
  const words = title.trim().split(/\s+/)
  let first = words.shift() || ''
  while (words.length && `${first} ${words[0]}`.length <= LABEL_LINE) first += ` ${words.shift()}`
  return words.length ? [cut(first), cut(words.join(' '))] : [cut(first)]
}

const DIRECTIONS = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowDown: [0, 1],
  ArrowUp: [0, -1],
}

/** Найближчий вузол у бік стрілки. Відхилення вбік «коштує» дорожче за відстань. */
export function nodeInDirection(ids, positions, fromId, key) {
  const direction = DIRECTIONS[key]
  const from = positions.get(fromId)
  if (!direction || !from) return null
  let best = null
  let bestCost = Infinity
  ids.forEach((id) => {
    if (id === fromId) return
    const p = positions.get(id)
    const along = (p.x - from.x) * direction[0] + (p.y - from.y) * direction[1]
    const aside = Math.abs((p.x - from.x) * direction[1]) + Math.abs((p.y - from.y) * direction[0])
    if (along <= 0 || aside > along * 2) return
    const cost = along + aside * 2
    if (cost < bestCost) {
      best = id
      bestCost = cost
    }
  })
  return best
}
