import type { MiddlewareHandler } from 'hono'
import { z } from 'zod'

export type SharedCache = {
  get: (key: string) => Promise<string | null>
  put: (key: string, value: string, ttlSeconds: number) => Promise<void>
}

export type CachePolicy = { freshMs: number; staleMs: number }

const Stored = z.object({ storedAt: z.number(), body: z.string(), cacheControl: z.string().nullable() })
type Stored = z.infer<typeof Stored>

const MIN_TTL_SECONDS = 60

function parseStored(text: string | null): Stored | null {
  if (text === null) return null
  try {
    const parsed = Stored.safeParse(JSON.parse(text))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

function toResponse(stored: Stored): Response {
  const headers = new Headers({ 'content-type': 'application/json' })
  if (stored.cacheControl) headers.set('cache-control', stored.cacheControl)
  return new Response(stored.body, { status: 200, headers })
}

export type CachePolicyOverride = (path: string, search: URLSearchParams) => CachePolicy | undefined

export function sharedCacheMiddleware(
  cache: SharedCache,
  policies: Readonly<Record<string, CachePolicy>>,
  now: () => number = Date.now,
  overridePolicy?: CachePolicyOverride,
): MiddlewareHandler {
  return async (c, next) => {
    if (c.req.method !== 'GET') return next()

    const url = new URL(c.req.url)
    const policy = overridePolicy?.(c.req.path, url.searchParams) ?? policies[c.req.path]
    if (!policy) return next()

    const key = `v1:${url.pathname}${url.search}`
    const stored = parseStored(await cache.get(key).catch(() => null))
    const age = stored ? now() - stored.storedAt : Infinity

    if (stored && age < policy.freshMs) return toResponse(stored)

    await next()

    if (c.res.status === 200) {
      const value: Stored = {
        storedAt: now(),
        body: await c.res.clone().text(),
        cacheControl: c.res.headers.get('cache-control'),
      }
      const ttlSeconds = Math.max(MIN_TTL_SECONDS, Math.ceil((policy.freshMs + policy.staleMs) / 1000))
      await cache.put(key, JSON.stringify(value), ttlSeconds).catch((err: unknown) => console.error(err))
    } else if (stored && c.res.status === 502 && age < policy.freshMs + policy.staleMs) {
      c.res = toResponse(stored)
    }
  }
}
