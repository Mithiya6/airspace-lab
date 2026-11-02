import { describe, expect, it, vi } from 'vitest'
import { createPromiseCache } from './promiseCache.ts'

describe('createPromiseCache', () => {
  it('drops the oldest entry once it holds more than maxEntries', async () => {
    const cached = createPromiseCache<string>({ ttlMs: 60_000, now: () => 0, maxEntries: 2 })
    const load = vi.fn(async (key: string) => key)

    await cached('a', () => load('a'))
    await cached('b', () => load('b'))
    await cached('c', () => load('c'))
    await cached('b', () => load('b'))
    await cached('a', () => load('a'))

    // 'b' was still cached; 'a' had been pushed out by 'c' and loads again.
    expect(load.mock.calls.map(([key]) => key)).toEqual(['a', 'b', 'c', 'a'])
  })

  it('does not cache a failure', async () => {
    const cached = createPromiseCache<string>({ ttlMs: 60_000, now: () => 0 })
    const load = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce('ok')

    await expect(cached('k', load)).rejects.toThrow('down')
    await expect(cached('k', load)).resolves.toBe('ok')
  })
})
