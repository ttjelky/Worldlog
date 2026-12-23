import { describe, expect, it } from 'vitest'
import {
  clusterItems,
  directionTo,
  exploredLand,
  fitPoints,
  formatDuration,
  gridLines,
  gridStep,
  interpolateView,
  nearestTo,
  parseFlatCoords,
  pathLength,
  pathMiddle,
  placeLabels,
  polygonArea,
  portalPoint,
  splitEvents,
  toScreen,
  toWorld,
  zoomAt,
} from './mapModel'

const size = { w: 1000, h: 800 }
const noInsets = { top: 0, right: 0, bottom: 0, left: 0 }

describe('вигляд мапи', () => {
  it('переводить блоки в пікселі й назад', () => {
    const view = { x: 100, z: -50, k: 0.5 }
    expect(toScreen(view, size, 100, -50)).toEqual({ x: 500, y: 400 })
    const p = toScreen(view, size, 340, 20)
    expect(toWorld(view, size, p.x, p.y)).toEqual({ x: 340, z: 20 })
  })

  it('масштабує довкола курсора', () => {
    const view = { x: 0, z: 0, k: 1 }
    const before = toWorld(view, size, 200, 100)
    const after = toWorld(zoomAt(view, size, 3, 200, 100), size, 200, 100)
    expect(after.x).toBeCloseTo(before.x)
    expect(after.z).toBeCloseTo(before.z)
  })

  it('вписує точки у вільну від панелей частину', () => {
    const points = [
      { x: -2000, z: -1000 },
      { x: 3000, z: 1500 },
    ]
    const insets = { top: 100, right: 340, bottom: 0, left: 0 }
    const view = fitPoints(points, size, insets)
    points.forEach(({ x, z }) => {
      const p = toScreen(view, size, x, z)
      expect(p.x).toBeGreaterThan(0)
      expect(p.x).toBeLessThan(660)
      expect(p.y).toBeGreaterThan(100)
      expect(p.y).toBeLessThan(800)
    })
    expect(fitPoints([{ x: 5, z: 5 }], size, noInsets).k).toBe(1.5)
  })

  it('перехід починається й закінчується точно', () => {
    const a = { x: 0, z: 0, k: 0.1 }
    const b = { x: 500, z: -200, k: 2 }
    expect(interpolateView(a, b, 0)).toEqual(a)
    const end = interpolateView(a, b, 1)
    expect(end.x).toBeCloseTo(500)
    expect(end.z).toBeCloseTo(-200)
    expect(end.k).toBeCloseTo(2)
  })
})

describe('сітка', () => {
  it('бере круглі кроки, не дрібніші за потрібні', () => {
    expect(gridStep(1)).toBe(100)
    expect(gridStep(0.5)).toBe(200)
    expect(gridStep(0.01)).toBe(10000)
    expect(gridStep(200)).toBe(1)
  })

  it('дає лінії в межах полотна без мінус нуля', () => {
    const lines = gridLines(0, 1, 400, 100)
    expect(lines.map((l) => l.value)).toEqual([-200, -100, 0, 100, 200])
    expect(Object.is(lines[2].value, 0)).toBe(true)
    expect(lines[2].at).toBe(200)
  })
})

describe('групи й підписи', () => {
  const items = [
    { key: 'a', x: 0, z: 0 },
    { key: 'b', x: 20, z: 0 },
    { key: 'c', x: 500, z: 0 },
  ]

  it('збирає близькі точки й розпускає їх на більшому масштабі', () => {
    expect(clusterItems(items, 1).map((g) => g.items.length)).toEqual([2, 1])
    expect(clusterItems(items, 4)).toHaveLength(3)
  })

  it('вибрана точка в групу не ховається', () => {
    const groups = clusterItems([{ ...items[0], solo: true }, items[1], items[2]], 1)
    expect(groups).toHaveLength(3)
  })

  it('пропускає підпис, що наліз би на інший, але не вибраний', () => {
    const near = [
      { key: 'a', x: 0, z: 0, label: 'Головна база' },
      { key: 'b', x: 60, z: 0, label: 'Алмазна шахта' },
    ]
    expect([...placeLabels(near, 1).shown]).toEqual(['a'])
    expect(placeLabels([near[0], { ...near[1], forced: true }], 1).shown.has('b')).toBe(true)
  })
})

describe('назви земель', () => {
  it('відсуваються від позначок', () => {
    const { offsets } = placeLabels([{ key: 'a', x: 0, z: 0, label: 'База' }], 1, [
      { id: 1, x: 0, z: 0, label: 'Долина' },
      { id: 2, x: 900, z: 0, label: 'Степ' },
    ])
    expect(offsets.get(1)).not.toBe(0)
    expect(offsets.get(2)).toBe(0)
  })
})

describe('досліджена земля', () => {
  it('ділить чанки між найближчими місцями', () => {
    const one = exploredLand([{ x: 0, z: 0, tone: 'base' }], [])
    expect(one.chunks).toBeGreaterThan(180)
    const two = exploredLand(
      [
        { x: 0, z: 0, tone: 'base' },
        { x: 64, z: 0, tone: 'mine' },
      ],
      [],
    )
    expect(two.chunks).toBeLessThan(one.chunks * 2)
    expect(two.tones.map((t) => t.tone).sort()).toEqual(['base', 'mine'])
  })

  it('не розкладає на чанки дорогу на пів світу', () => {
    const points = [
      [0, 0],
      [20_000_000, 0],
    ]
    expect(exploredLand([], [{ points, tone: 'road' }]).chunks).toBe(0)
  })
})

describe('відстані', () => {
  const square = [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ]

  it('рахує довжину, площу й середину', () => {
    expect(pathLength(square)).toBe(30)
    expect(polygonArea(square)).toBe(100)
    expect(pathMiddle(square)).toEqual({ x: 10, z: 5 })
  })

  it('називає сторону світу: північ — менші Z', () => {
    const from = { x: 0, z: 0 }
    expect(directionTo(from, { x: 0, z: -10 })).toBe('північ')
    expect(directionTo(from, { x: 10, z: 0 })).toBe('схід')
    expect(directionTo(from, { x: -10, z: 10 })).toBe('південний захід')
    expect(directionTo(from, { x: -10, z: 0 })).toBe('захід')
  })

  it('пише час по-людськи', () => {
    expect(formatDuration(0.2)).toBe('1 с')
    expect(formatDuration(59)).toBe('59 с')
    expect(formatDuration(300)).toBe('5 хв')
    expect(formatDuration(3600)).toBe('1 год')
    expect(formatDuration(5400)).toBe('1 год 30 хв')
  })

  it('знаходить найближчі місця', () => {
    const places = [
      { id: 1, x: 100, z: 0 },
      { id: 2, x: 5, z: 0 },
    ]
    expect(nearestTo({ x: 0, z: 0 }, places, 1)[0].place.id).toBe(2)
  })
})

describe('події, портали, пошук', () => {
  it('подія поруч із локацією належить локації', () => {
    const { atLocation, loose } = splitEvents(
      [
        { id: 1, x: 10, z: 0 },
        { id: 2, x: 900, z: 0 },
      ],
      [{ id: 7, x: 0, z: 0 }],
    )
    expect(atLocation.get(7).map((e) => e.id)).toEqual([1])
    expect(loose.map((e) => e.id)).toEqual([2])
  })

  it('рахує портал в обидва боки, а в Енді порталів немає', () => {
    expect(portalPoint({ x: 120, z: -340 }, 'overworld')).toEqual({ x: 15, z: -43 })
    expect(portalPoint({ x: 15, z: -43 }, 'nether')).toEqual({ x: 120, z: -344 })
    expect(portalPoint({ x: 1, z: 1 }, 'end')).toBeNull()
  })

  it('розбирає дві координати з пошуку', () => {
    expect(parseFlatCoords(' 120, -340 ')).toEqual({ x: 120, z: -340 })
    expect(parseFlatCoords('база 12')).toBeNull()
  })
})
