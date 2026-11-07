import { Hono } from 'hono'
import { describe, expect, it, vi } from 'vitest'
import { sharedCacheMiddleware, type SharedCache } from './sharedCache.ts'

const HOUR = 60 * 60 * 1000

function memoryCache(): SharedCache & { store: Map<string, string> } {
  const store = new Map<string, string>()
  return {
    store,
    get: async (key) => store.get(key) ?? null,
    put: async (key, value) => {
      store.set(key, value)
    },
  }
}

function setup(cache: SharedCache, upstream: () => Response, staleMs = 7 * 24 * HOUR) {
  let time = 0
  const handler = vi.fn(upstream)
  const app = new Hono()
  app.use(sharedCacheMiddleware(cache, { '/data': { freshMs: 24 * HOUR, staleMs } }, () => time))
  app.get('/data', () => handler())
  app.get('/other', () => handler())
  return {
    handler,
    get: (path = '/data?region=sfbay') => app.request(path),
    advance: (ms: number) => {
      time += ms
    },
  }
}

const ok = (body: string) => () =>
  new Response(body, { status: 200, headers: { 'cache-control': 'public, max-age=3600' } })
const failing = () => new Response('{"error":{}}', { status: 502 })

describe('sharedCacheMiddleware', () => {
  it('serves a fresh copy without calling upstream again', async () => {
    const t = setup(memoryCache(), ok('{"a":1}'))
    await t.get()
    t.advance(HOUR)
    const res = await t.get()

    expect(t.handler).toHaveBeenCalledTimes(1)
    expect(await res.text()).toBe('{"a":1}')
    expect(res.headers.get('cache-control')).toBe('public, max-age=3600')
  })

  it('asks upstream again once the copy is no longer fresh', async () => {
    const t = setup(memoryCache(), ok('{"a":1}'))
    await t.get()
    t.advance(25 * HOUR)
    await t.get()

    expect(t.handler).toHaveBeenCalledTimes(2)
  })

  it('serves the stale copy when upstream fails', async () => {
    const cache = memoryCache()
    const good = setup(cache, ok('{"a":1}'))
    await good.get()
    const bad = setup(cache, failing)
    bad.advance(3 * 24 * HOUR)
    const res = await bad.get()

    expect(res.status).toBe(200)
    expect(await res.text()).toBe('{"a":1}')
  })

  it('passes the failure through when there is no stale allowance', async () => {
    const cache = memoryCache()
    await setup(cache, ok('{"a":1}'), 0).get()
    const bad = setup(cache, failing, 0)
    bad.advance(25 * HOUR)

    expect((await bad.get()).status).toBe(502)
  })

  it('keeps different queries apart and ignores unlisted routes', async () => {
    const cache = memoryCache()
    const t = setup(cache, ok('{"a":1}'))
    await t.get('/data?region=sfbay')
    await t.get('/data?region=other')
    await t.get('/other')

    expect(t.handler).toHaveBeenCalledTimes(3)
    expect([...cache.store.keys()]).toEqual(['v1:/data?region=sfbay', 'v1:/data?region=other'])
  })

  it('still answers when the cache itself fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const broken: SharedCache = {
      get: () => Promise.reject(new Error('kv down')),
      put: () => Promise.reject(new Error('kv down')),
    }
    const res = await setup(broken, ok('{"a":1}')).get()

    expect(res.status).toBe(200)
    expect(await res.text()).toBe('{"a":1}')
  })
})
