import { forceCollide, forceLink, forceManyBody, forceSimulation } from 'd3-force'
import styles from './WikiGraph.module.css'

export const NS = 'http://www.w3.org/2000/svg'

export const PAD = 90

export const ZOOM_MIN = 0.25
export const ZOOM_MAX = 4
export const FIT_MAX = 1.1

export function make(name, attrs) {
  const el = document.createElementNS(NS, name)
  for (const [key, value] of Object.entries(attrs || {})) {
    if (key === 'text') el.textContent = value
    else if (value !== undefined) el.setAttribute(key, value)
  }
  return el
}

// Створює макет і малює граф у шарі viewport. Повертає об'єкт з даними
// для керування (прив'язка вузлів, ребер, симуляції) та fit-параметрами.
// pinned: {id: {x, y}} — збережені користувачем позиції, фіксуються через fx/fy.
export function buildGraph(svg, canvas, viewport, nodes, edges, pinned) {
  while (viewport.firstChild) viewport.removeChild(viewport.firstChild)

  const cw = Math.max(canvas.clientWidth, 300)
  const ch = Math.max(canvas.clientHeight, 300)

  const n = nodes.length
  const spacing = n > 60 ? 105 : n > 30 ? 140 : n > 14 ? 175 : 200
  const charge = n > 60 ? -650 : n > 30 ? -460 : n > 14 ? -320 : -260
  const collideR = n > 60 ? 30 : 38

  const degrees = new Map(nodes.map((nd) => [nd.id, 0]))
  edges.forEach((e) => {
    degrees.set(e.source, (degrees.get(e.source) || 0) + 1)
    degrees.set(e.target, (degrees.get(e.target) || 0) + 1)
  })

  const simNodes = nodes.map((nd) => {
    const saved = pinned?.[String(nd.id)]
    return saved ? { ...nd, fx: saved.x, fy: saved.y } : { ...nd }
  })
  const simEdges = edges.map((e) => ({
    source: e.source,
    target: e.target,
    kind: e.kind,
    label: (e.label || '').trim(),
  }))

  const simulation = forceSimulation(simNodes)
    .force(
      'link',
      forceLink(simEdges)
        .id((d) => d.id)
        .distance(spacing)
        .strength(0.5),
    )
    .force('charge', forceManyBody(charge))
    .force('collide', forceCollide(collideR))
    .stop()
  simulation.alphaDecay(0.04)
  simulation.velocityDecay(0.4)
  // Великі графи збігаються швидше за меншу кількість тіків,
  // щоб не блокувати головний потік на секунди.
  const ticks = n > 120 ? 200 : n > 60 ? 350 : 600
  for (let i = 0; i < ticks; i++) simulation.tick()

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  simNodes.forEach((nd) => {
    if (!Number.isFinite(nd.x) || !Number.isFinite(nd.y)) return
    if (nd.x < minX) minX = nd.x
    if (nd.y < minY) minY = nd.y
    if (nd.x > maxX) maxX = nd.x
    if (nd.y > maxY) maxY = nd.y
  })
  if (!Number.isFinite(minX)) {
    minX = 0
    minY = 0
    maxX = 300
    maxY = 300
  }
  const bw = maxX - minX + PAD * 2
  const bh = maxY - minY + PAD * 2

  // Ребра: для паралельних / двосторонніх пар (A→B і B→A) додаємо кривизну, щоб не зливались.
  const pairCounts = new Map()
  simEdges.forEach((e) => {
    if (!e.source || !e.target || e.source === e.target) return
    const key = [String(e.source.id), String(e.target.id)].sort().join('|')
    pairCounts.set(key, (pairCounts.get(key) || 0) + 1)
  })
  const pairSeen = new Map()

  const edgeEls = []
  const edgeLabelEls = []
  simEdges.forEach((e) => {
    if (!e.source || !e.target || e.source === e.target) return
    const key = [String(e.source.id), String(e.target.id)].sort().join('|')
    const total = pairCounts.get(key) || 1
    const idx = pairSeen.get(key) || 0
    pairSeen.set(key, idx + 1)
    const curveOffset = total > 1 ? (idx - (total - 1) / 2) * 32 : 0

    const path = make('path', {
      class: styles.edge,
      fill: 'none',
      stroke: e.kind === 'rel' ? 'var(--card-border-strong)' : 'var(--card-border)',
      'stroke-width': e.kind === 'rel' ? 2 : 1.5,
    })
    path.__nodes = [e.source, e.target]
    path.__kind = e.kind
    path.__curve = curveOffset
    viewport.appendChild(path)
    edgeEls.push(path)

    if (e.label) {
      const lbl = make('text', {
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
        fill: 'var(--card-muted)',
        'font-size': '11',
        'font-weight': '600',
        style: 'pointer-events: none; user-select: none;',
        text: e.label,
      })
      lbl.__nodes = [e.source, e.target]
      lbl.__curve = curveOffset
      viewport.appendChild(lbl)
      edgeLabelEls.push(lbl)
    }
  })

  // Вузли
  const nodeEls = new Map()
  const measurer = make('text', {
    class: styles.nodeLabel,
    visibility: 'hidden',
    'aria-hidden': 'true',
  })
  viewport.appendChild(measurer)
  simNodes.forEach((nd) => {
    const g = drawNode(simNodes, nd, degrees.get(nd.id) || 1, measurer)
    g.__node = nd
    viewport.appendChild(g)
    nodeEls.set(nd.id, g)
  })

  const edgeMid = (s, t, curve) => {
    const mx = (s.x + t.x) / 2
    const my = (s.y + t.y) / 2
    if (!curve) return { cx: mx, cy: my, lx: mx, ly: my - 6 }
    const dx = t.x - s.x
    const dy = t.y - s.y
    const len = Math.hypot(dx, dy) || 1
    const nx = -dy / len
    const ny = dx / len
    const cx = mx + nx * curve
    const cy = my + ny * curve
    // Точка на квадратичній кривій Безьє при t=0.5
    return {
      cx,
      cy,
      lx: 0.25 * s.x + 0.5 * cx + 0.25 * t.x,
      ly: 0.25 * s.y + 0.5 * cy + 0.25 * t.y,
    }
  }

  const position = () => {
    edgeEls.forEach((path) => {
      const [s, t] = path.__nodes
      const curve = path.__curve
      if (!curve) {
        path.setAttribute('d', `M ${s.x} ${s.y} L ${t.x} ${t.y}`)
      } else {
        const { cx, cy } = edgeMid(s, t, curve)
        path.setAttribute('d', `M ${s.x} ${s.y} Q ${cx} ${cy} ${t.x} ${t.y}`)
      }
    })
    edgeLabelEls.forEach((lbl) => {
      const [s, t] = lbl.__nodes
      const { lx, ly } = edgeMid(s, t, lbl.__curve)
      lbl.setAttribute('x', lx)
      lbl.setAttribute('y', ly)
    })
    simNodes.forEach((nd) => {
      const g = nodeEls.get(nd.id)
      if (g) g.setAttribute('transform', `translate(${nd.x}, ${nd.y})`)
    })
  }
  position()

  const fit = (viewRef, apply) => {
    const k = Math.min(FIT_MAX, Math.min(cw / bw, ch / bh))
    const tx = (cw - bw * k) / 2 - minX * k
    const ty = (ch - bh * k) / 2 - minY * k
    viewRef.current = { k, tx, ty }
    apply()
  }

  const interactions = {
    viewport,
    simNodes,
    nodeEls,
    edgeEls,
    position,
  }

  return { cw, ch, fit, interactions }
}

export const LABEL_MAXW = 150

export function wrapLabel(title, maxW, measurer) {
  const measure = (s) => {
    measurer.textContent = s
    return measurer.getComputedTextLength()
  }
  const words = String(title || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (words.length === 0) return []
  const lines = []
  let line = ''
  const flush = () => {
    if (line) lines.push(line)
    line = ''
  }
  const sliceWord = (word) => {
    let cur = ''
    for (const ch of word) {
      const trial = cur + ch
      if (cur && measure(trial) > maxW) {
        lines.push(cur)
        cur = ch
      } else {
        cur = trial
      }
    }
    if (cur) lines.push(cur)
  }

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word
    if (measure(candidate) <= maxW) {
      line = candidate
    } else {
      flush()
      if (measure(word) > maxW) sliceWord(word)
      else line = word
    }
  }
  flush()
  return lines
}

export const TYPE_MONOGRAM = {
  location: 'Л',
  character: 'П',
  faction: 'Ф',
  kingdom: 'К',
  region: 'Р',
  item: 'А',
  event: 'Пд',
  war: 'В',
  custom: 'W',
  player: 'Г',
  project: 'Пр',
  todo: 'З',
  note: 'Н',
  bookmark: 'С',
  idea: 'І',
}

export function drawNode(simNodes, node, degree, measurer) {
  const isExternal = typeof node.id === 'string' && node.id.includes(':')
  const isClickableExternal = typeof node.id === 'string' && node.id.startsWith('location:')
  const r = isExternal ? 24 : Math.min(34, 16 + degree * 2)
  const gAttrs = { class: isExternal ? styles.nodeExternal : styles.node }
  if (!isExternal || isClickableExternal) {
    gAttrs.tabindex = 0
    gAttrs.role = 'button'
    gAttrs['aria-label'] = node.title
    if (isClickableExternal) gAttrs.style = 'cursor: pointer'
  }
  const g = make('g', gAttrs)

  const circle = make('circle', {
    r,
  })
  g.appendChild(circle)

  const nodeType = isExternal
    ? String(node.id).split(':')[0]
    : node.type || node.page_type || 'custom'
  const monogram = TYPE_MONOGRAM[nodeType] || (node.title || '?')[0].toUpperCase()

  g.appendChild(
    make('text', {
      x: 0,
      y: 1,
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
      class: styles.nodeEmoji,
      text: monogram,
    }),
  )

  const labelLines = wrapLabel(node.title, LABEL_MAXW, measurer)
  const text = make('text', {
    x: 0,
    y: r + 16,
    'text-anchor': 'middle',
    class: styles.nodeLabel,
  })
  labelLines.forEach((ln, i) => {
    text.appendChild(make('tspan', { x: 0, dy: i > 0 ? '1.3em' : 0, text: ln }))
  })
  g.appendChild(text)

  g.appendChild(make('title', { text: node.title }))
  return g
}
