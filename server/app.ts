import { Hono } from 'hono'
import { secureHeaders } from 'hono/secure-headers'
import { CeilingEvidence, EVIDENCE_WINDOW_MS, type EvidenceAggregate } from '@common/ceilingEvidence.ts'
import type { ApiError } from '@common/error.ts'
import { isInBounds } from '@common/geo.ts'
import type { HealthResponse } from '@common/health.ts'
import { REGION_IDS, REGIONS } from '@common/regions.ts'
import { z } from 'zod'
import type { EvidenceStore } from './evidence/types.ts'
import type { AirspaceProvider } from './providers/AirspaceProvider.ts'
import type { ElevationProvider } from './providers/ElevationProvider.ts'
import { UpstreamError } from './providers/errors.ts'
import type { RestrictionProvider } from './providers/RestrictionProvider.ts'
import type { TrafficProvider } from './providers/TrafficProvider.ts'
import type { UasGridProvider } from './providers/UasGridProvider.ts'
import { sharedCacheMiddleware, type CachePolicy, type SharedCache } from './sharedCache.ts'

type AppDeps = {
  trafficProvider: TrafficProvider
  airspaceProvider: AirspaceProvider
  uasGridProvider: UasGridProvider
  elevationProvider: ElevationProvider
  restrictionProvider: RestrictionProvider
  tfrProvider: RestrictionProvider
  /** Counts of low passes. The worker uses D1; Node dev and the tests use an in-memory store. */
  evidenceStore: EvidenceStore
  /** Resolves false when this client is over its limit. Without one, nothing is limited (local dev). */
  rateLimit?: (key: string) => Promise<boolean>
  /** Shared across server instances. Without one, each instance relies on its own memory (local dev). */
  sharedCache?: SharedCache
}

const HOUR_MS = 60 * 60 * 1000
const CHART_POLICY: CachePolicy = { freshMs: 24 * HOUR_MS, staleMs: 7 * 24 * HOUR_MS }
// Shared cache policies by route. A TFR list is never served stale: "TFRs unavailable" beats an old list.
// Traffic is not here: it changes every few seconds.
const SHARED_CACHE_POLICIES: Record<string, CachePolicy> = {
  '/api/airspace': CHART_POLICY,
  '/api/uas-grid': CHART_POLICY,
  '/api/restrictions': CHART_POLICY,
  '/api/tfrs': { freshMs: 10 * 60 * 1000, staleMs: 0 },
  // One D1 read of the 24 h window every 15 min. An hour of stale data stands in if that read fails.
  '/api/ceiling-evidence': { freshMs: 15 * 60 * 1000, staleMs: HOUR_MS },
}

const RETRY_AFTER_SECONDS = 60
// Airspace, the drone grid and the charted restrictions change in cycles of weeks, so the browser can keep
// them for an hour.
const CHART_CACHE_CONTROL = 'public, max-age=3600'
// Terrain does not change; a day keeps repeat clicks off the slow upstream entirely.
const ELEVATION_CACHE_CONTROL = 'public, max-age=86400'
// TFRs appear at short notice; with the server's 15 min cache, a new one shows within about 20 min.
const TFR_CACHE_CONTROL = 'public, max-age=300'

// A known region id, not a free bbox, so a client can never ask for the whole world.
const RegionQuery = z.object({ region: z.enum(REGION_IDS) })

// A point, but only inside the named region's bounds: the same rule, for a single position.
const PointQuery = RegionQuery.extend({ lng: z.coerce.number(), lat: z.coerce.number() }).refine(
  ({ region, lng, lat }) => isInBounds([lng, lat], REGIONS[region].dataBounds),
)

const invalidRegion: ApiError = {
  error: { code: 'invalid_query', message: `region must be one of: ${REGION_IDS.join(', ')}` },
}

const invalidPoint: ApiError = {
  error: { code: 'invalid_query', message: 'lng and lat must be numbers inside the region' },
}

export function createApp({
  trafficProvider,
  airspaceProvider,
  uasGridProvider,
  elevationProvider,
  restrictionProvider,
  tfrProvider,
  evidenceStore,
  rateLimit,
  sharedCache,
}: AppDeps) {
  const app = new Hono().basePath('/api')

  // The API only returns JSON, so its CSP can forbid everything.
  app.use(secureHeaders({ contentSecurityPolicy: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } }))

  if (rateLimit) {
    app.use(async (c, next) => {
      // There are no user accounts, so the client IP is the only key. Cloudflare sets this header.
      const key = c.req.header('cf-connecting-ip') ?? 'unknown'
      if (await rateLimit(key)) return next()
      const body: ApiError = { error: { code: 'rate_limited', message: 'Too many requests, try again shortly' } }
      c.header('Retry-After', String(RETRY_AFTER_SECONDS))
      return c.json(body, 429)
    })
  }

  if (sharedCache) app.use(sharedCacheMiddleware(sharedCache, SHARED_CACHE_POLICIES))

  app.get('/health', (c) => {
    const body: HealthResponse = { status: 'ok', time: new Date().toISOString() }
    return c.json(body)
  })

  app.get('/traffic', async (c) => {
    const query = RegionQuery.safeParse(c.req.query())
    if (!query.success) return c.json(invalidRegion, 400)
    return c.json(await trafficProvider.getSnapshot(REGIONS[query.data.region].dataBounds))
  })

  app.get('/airspace', async (c) => {
    const query = RegionQuery.safeParse(c.req.query())
    if (!query.success) return c.json(invalidRegion, 400)
    const snapshot = await airspaceProvider.getSnapshot(REGIONS[query.data.region].dataBounds)
    c.header('Cache-Control', CHART_CACHE_CONTROL)
    return c.json(snapshot)
  })

  app.get('/uas-grid', async (c) => {
    const query = RegionQuery.safeParse(c.req.query())
    if (!query.success) return c.json(invalidRegion, 400)
    const grid = await uasGridProvider.getGrid(REGIONS[query.data.region].dataBounds)
    c.header('Cache-Control', CHART_CACHE_CONTROL)
    return c.json(grid)
  })

  app.get('/restrictions', async (c) => {
    const query = RegionQuery.safeParse(c.req.query())
    if (!query.success) return c.json(invalidRegion, 400)
    const snapshot = await restrictionProvider.getRestrictions(REGIONS[query.data.region].dataBounds)
    c.header('Cache-Control', CHART_CACHE_CONTROL)
    return c.json(snapshot)
  })

  // Its own route, so a TFR feed failure is a failed request ("TFRs unavailable"), never an empty list.
  app.get('/tfrs', async (c) => {
    const query = RegionQuery.safeParse(c.req.query())
    if (!query.success) return c.json(invalidRegion, 400)
    const snapshot = await tfrProvider.getRestrictions(REGIONS[query.data.region].dataBounds)
    c.header('Cache-Control', TFR_CACHE_CONTROL)
    return c.json(snapshot)
  })

  app.get('/ceiling-evidence', async (c) => {
    const query = RegionQuery.safeParse(c.req.query())
    if (!query.success) return c.json(invalidRegion, 400)
    const windowEnd = Date.now()
    const windowStart = windowEnd - EVIDENCE_WINDOW_MS
    // Rethrown as an upstream failure so the shared cache can answer with its stale copy.
    let aggregate: EvidenceAggregate
    try {
      aggregate = await evidenceStore.aggregate(windowStart, windowEnd)
    } catch (cause) {
      throw new UpstreamError('evidence store unavailable', { cause })
    }
    const body = CeilingEvidence.parse({
      region: query.data.region,
      windowStart,
      windowEnd,
      minutesExpected: EVIDENCE_WINDOW_MS / 60_000,
      minutesCollected: aggregate.minutesCollected,
      cells: aggregate.cells,
    })
    return c.json(body)
  })

  app.get('/elevation', async (c) => {
    const query = PointQuery.safeParse(c.req.query())
    if (!query.success) return c.json(invalidPoint, 400)
    const elevation = await elevationProvider.getElevation([query.data.lng, query.data.lat])
    c.header('Cache-Control', ELEVATION_CACHE_CONTROL)
    return c.json(elevation)
  })

  app.notFound((c) => {
    const body: ApiError = { error: { code: 'not_found', message: `No route for ${c.req.method} ${c.req.path}` } }
    return c.json(body, 404)
  })

  app.onError((err, c) => {
    console.error(err)
    if (err instanceof UpstreamError) {
      const body: ApiError = { error: { code: 'upstream_unavailable', message: 'A data source is unavailable' } }
      return c.json(body, 502)
    }
    const body: ApiError = { error: { code: 'internal', message: 'Internal server error' } }
    return c.json(body, 500)
  })

  return app
}
