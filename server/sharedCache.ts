import type { MiddlewareHandler } from 'hono'
import { z } from 'zod'

/** Text storage shared by every server instance (Workers KV in production). */
export type SharedCache = {
  get: (key: string) => Promise<string | null>
  put: (key: string, value: string, ttlSeconds: number) => Promise<void>
}

/** How long an answer is served without asking upstream, and how long after that it may stand in for a failure. */
export type CachePolicy = { freshMs: number; staleMs: number }

const Stored = z.object({ storedAt: z.number(), body: z.string(), cacheControl: z.string().nullable() })
type Stored = z.infer<typeof Stored>

// KV refuses expirations shorter than a minute.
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

/**
 * Serves listed GET routes from a shared cache. A fresh copy skips upstream entirely; when upstream fails (502),
 * a copy younger than freshMs + staleMs is served instead. The cache never breaks a request: its errors are ignored.
 */
export function sharedCacheMiddleware(
  cache: SharedCache,
  policies: Readonly<Record<string, CachePolicy>>,
  now: () => number = Date.now,
): MiddlewareHandler {
  return async (c, next) => {
    const policy = policies[c.req.path]
    if (!policy || c.req.method !== 'GET') return next()

    const url = new URL(c.req.url)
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
