import { describe, expect, it } from 'vitest'
import {
  buildModel,
  computeLayout,
  fitView,
  labelLines,
  nodeInDirection,
  zoomAt,
} from './graphModel'
import { linksLabel } from './graphMeta'

const data = {
  nodes: [{ id: 1 }, { id: 2 }, { id: 'todo:3' }, { id: 4 }],
  edges: [
    { source: 1, target: 2, kind: 'rel' },
    { source: 'todo:3', target: 1, kind: 'rel' },
    { source: 1, target: 99, kind: 'link' },
  ],
}

describe('graphModel', () => {
  it('drops edges to missing nodes and knows both directions', () => {
    const { edges, links } = buildModel(data)
    expect(edges).toHaveLength(2)
    expect(links.get(1).map((l) => [l.id, l.outgoing])).toEqual([
      [2, true],
      ['todo:3', false],
    ])
  })

  it('keeps saved positions and puts lonely nodes below the rest', () => {
    const layout = computeLayout(buildModel(data), { 1: { x: 500, y: -40 } })
    expect(layout.get(1)).toEqual({ x: 500, y: -40 })
    expect(layout.get(4).y).toBeGreaterThan(Math.max(layout.get(2).y, layout.get('todo:3').y))
  })

  it('fit keeps every node inside the canvas', () => {
    const points = [
      { x: -900, y: -300 },
      { x: 700, y: 500 },
    ]
    const { k, tx, ty } = fitView(points, { w: 800, h: 500 })
    points.forEach((p) => {
      expect(p.x * k + tx).toBeGreaterThan(0)
      expect(p.x * k + tx).toBeLessThan(800)
      expect(p.y * k + ty).toBeGreaterThan(0)
      expect(p.y * k + ty).toBeLessThan(500)
    })
  })

  it('zoom keeps the point under the cursor', () => {
    const view = { k: 1, tx: 30, ty: 40 }
    const next = zoomAt(view, 1.5, 130, 90)
    expect((130 - next.tx) / next.k).toBeCloseTo((130 - view.tx) / view.k)
    expect((90 - next.ty) / next.k).toBeCloseTo((90 - view.ty) / view.k)
  })

  it('arrow keys pick the nearest node in that direction', () => {
    const at = new Map([
      ['a', { x: 0, y: 0 }],
      ['b', { x: 100, y: 10 }],
      ['c', { x: 60, y: 200 }],
    ])
    expect(nodeInDirection([...at.keys()], at, 'a', 'ArrowRight')).toBe('b')
    expect(nodeInDirection([...at.keys()], at, 'a', 'ArrowDown')).toBe('c')
    expect(nodeInDirection([...at.keys()], at, 'a', 'ArrowLeft')).toBeNull()
  })

  it('labels take at most two lines, counts are declined', () => {
    expect(labelLines('Стара вежа')).toEqual(['Стара вежа'])
    expect(labelLines('Велика бібліотека північного королівства')).toHaveLength(2)
    expect([1, 3, 11, 22, 25].map(linksLabel)).toEqual([
      '1 звʼязок',
      '3 звʼязки',
      '11 звʼязків',
      '22 звʼязки',
      '25 звʼязків',
    ])
  })
})
