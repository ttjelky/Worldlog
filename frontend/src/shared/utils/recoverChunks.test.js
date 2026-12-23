import { describe, expect, it, vi } from 'vitest'
import { recoverFromChunkError } from './recoverChunks'

const setup = (ping) => {
  const data = {}
  return {
    storage: { getItem: (k) => data[k] ?? null, setItem: (k, v) => (data[k] = v) },
    ping,
    reload: vi.fn(),
  }
}

describe('recoverFromChunkError', () => {
  it('перезавантажує сторінку лише раз, доки не мине пауза', async () => {
    const env = setup(async () => ({ ok: true }))
    expect(await recoverFromChunkError({ ...env, now: 100000 })).toBe(true)
    expect(await recoverFromChunkError({ ...env, now: 105000 })).toBe(false)
    expect(await recoverFromChunkError({ ...env, now: 120000 })).toBe(true)
    expect(env.reload).toHaveBeenCalledTimes(2)
  })

  it('не перезавантажує, коли сервер недоступний', async () => {
    const env = setup(async () => {
      throw new Error('offline')
    })
    expect(await recoverFromChunkError({ ...env, now: 100000 })).toBe(false)
    expect(env.reload).not.toHaveBeenCalled()
  })
})
