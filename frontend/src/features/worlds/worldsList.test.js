import { describe, expect, it } from 'vitest'
import { pickCurrentWorld, pickNextTodos, selectWorlds } from './worldsList'

const worlds = [
  { id: 3, name: 'Яр', created_at: '2026-03-01', todos_count: 4, todos_done: 1 },
  { id: 2, name: 'Вербова', created_at: '2026-02-01', seed: '-417', todos_count: 2, todos_done: 2 },
  { id: 1, name: 'База', created_at: '2026-01-01', description: 'Острів' },
]
const ids = (list) => list.map((w) => w.id)

describe('pickCurrentWorld', () => {
  it('returns the last opened world', () => {
    expect(pickCurrentWorld(worlds, '1').id).toBe(1)
  })

  it('falls back to the newest world when the last one is gone', () => {
    expect(pickCurrentWorld(worlds, '99').id).toBe(3)
    expect(pickCurrentWorld(worlds, null).id).toBe(3)
    expect(pickCurrentWorld([], null)).toBeNull()
  })
})

describe('selectWorlds', () => {
  it('searches by name, description and seed', () => {
    expect(ids(selectWorlds(worlds, { search: 'верб' }))).toEqual([2])
    expect(ids(selectWorlds(worlds, { search: 'острів' }))).toEqual([1])
    expect(ids(selectWorlds(worlds, { search: '-417' }))).toEqual([2])
  })

  it('sorts without changing the source list', () => {
    expect(ids(selectWorlds(worlds, { sort: 'name' }))).toEqual([1, 2, 3])
    expect(ids(selectWorlds(worlds, { sort: 'progress' }))).toEqual([2, 3, 1])
    expect(ids(selectWorlds(worlds, { sort: 'oldest' }))).toEqual([1, 2, 3])
    expect(ids(worlds)).toEqual([3, 2, 1])
  })
})

describe('pickNextTodos', () => {
  it('puts the closest deadlines first and skips done tasks', () => {
    const todos = [
      { id: 1, order: 0 },
      { id: 2, order: 1, due_date: '2026-05-02' },
      { id: 3, order: 2, due_date: '2026-05-01' },
      { id: 4, order: 3, due_date: '2026-04-01', is_done: true },
      { id: 5, order: 4 },
    ]
    expect(ids(pickNextTodos(todos))).toEqual([3, 2, 1])
  })
})
