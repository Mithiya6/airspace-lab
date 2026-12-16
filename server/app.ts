import { Hono } from 'hono'
import { secureHeaders } from 'hono/secure-headers'
import {
  CeilingEvidence,
  EvidenceWindow,
  evidenceWindowMs,
  type EvidenceAggregate,
} from '@common/ceilingEvidence.ts'
import type { ApiError } from '@common/error.ts'
import { isInBounds } from '@common/geo.ts'
import type { HealthResponse } from '@common/health.ts'
import { REGION_IDS, REGIONS } from '@common/regions.ts'
import { z } from 'zod'
import type { EvidenceStore } from './evidence/types.ts'
import type { AirportProvider } from './providers/AirportProvider.ts'
import type { AirspaceProvider } from './providers/AirspaceProvider.ts'
import type { ElevationProvider } from './providers/ElevationProvider.ts'
import { UpstreamError } from './providers/errors.ts'
import type { RestrictionProvider } from './providers/RestrictionProvider.ts'
import type { TrafficProvider } from './providers/TrafficProvider.ts'
import type { UasGridProvider } from './providers/UasGridProvider.ts'
import type { WeatherProvider } from './providers/WeatherProvider.ts'
import { sharedCacheMiddleware, type CachePolicy, type SharedCache } from './sharedCache.ts'

type AppDeps = {
  trafficProvider: TrafficProvider
  airportProvider: AirportProvider
  weatherProvider: WeatherProvider
  airspaceProvider: AirspaceProvider
  uasGridProvider: UasGridProvider
  elevationProvider: ElevationProvider
  restrictionProvider: RestrictionProvider
  tfrProvider: RestrictionProvider
  evidenceStore: EvidenceStore
  rateLimit?: (key: string) => Promise<boolean>
  sharedCache?: SharedCache
}

const HOUR_MS = 60 * 60 * 1000
const CHART_POLICY: CachePolicy = { freshMs: 24 * HOUR_MS, staleMs: 7 * 24 * HOUR_MS }
// A stale METAR is still usable because each observation carries its own time.
const WEATHER_POLICY: CachePolicy = { freshMs: 5 * 60 * 1000, staleMs: 30 * 60 * 1000 }
const EVIDENCE_CACHE_24H: CachePolicy = { freshMs: 15 * 60 * 1000, staleMs: HOUR_MS }
const EVIDENCE_CACHE_LONG: CachePolicy = { freshMs: 6 * HOUR_MS, staleMs: 24 * HOUR_MS }

const SHARED_CACHE_POLICIES: Record<string, CachePolicy> = {
  '/api/airports': CHART_POLICY,
  '/api/weather': WEATHER_POLICY,
  '/api/airspace': CHART_POLICY,
  '/api/uas-grid': CHART_POLICY,
  '/api/restrictions': CHART_POLICY,
  '/api/tfrs': { freshMs: 10 * 60 * 1000, staleMs: 0 },
  '/api/ceiling-evidence': EVIDENCE_CACHE_24H,
}

function evidenceCachePolicy(search: URLSearchParams): CachePolicy {
  const window = EvidenceWindow.safeParse(search.get('window') ?? '24h')
  if (window.success && window.data !== '24h') return EVIDENCE_CACHE_LONG
  return EVIDENCE_CACHE_24H
}

const RETRY_AFTER_SECONDS = 60
const CHART_CACHE_CONTROL = 'public, max-age=3600'
const WEATHER_CACHE_CONTROL = 'public, max-age=120'
const ELEVATION_CACHE_CONTROL = 'public, max-age=86400'
const TFR_CACHE_CONTROL = 'public, max-age=300'

const RegionQuery = z.object({ region: z.enum(REGION_IDS) })
const EvidenceQuery = RegionQuery.extend({
  window: EvidenceWindow.default('24h'),
})

const invalidEvidenceWindow: ApiError = {
  error: { code: 'invalid_query', message: 'window must be one of: 24h, 7d, 30d' },
}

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
  airportProvider,
  weatherProvider,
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

  app.use(secureHeaders({ contentSecurityPolicy: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } }))

  if (rateLimit) {
    app.use(async (c, next) => {
      const key = c.req.header('cf-connecting-ip') ?? 'unknown'
      if (await rateLimit(key)) return next()
      const body: ApiError = { error: { code: 'rate_limited', message: 'Too many requests, try again shortly' } }
      c.header('Retry-After', String(RETRY_AFTER_SECONDS))
      return c.json(body, 429)
    })
  }

  if (sharedCache) {
    app.use(
      sharedCacheMiddleware(sharedCache, SHARED_CACHE_POLICIES, Date.now, (path, search) =>
        path === '/api/ceiling-evidence' ? evidenceCachePolicy(search) : undefined,
      ),
    )
  }

  app.get('/health', (c) => {
    const body: HealthResponse = { status: 'ok', time: new Date().toISOString() }
    return c.json(body)
  })

  app.get('/traffic', async (c) => {
    const query = RegionQuery.safeParse(c.req.query())
    if (!query.success) return c.json(invalidRegion, 400)
    return c.json(await trafficProvider.getSnapshot(REGIONS[query.data.region].dataBounds))
  })

  app.get('/airports', async (c) => {
    const query = RegionQuery.safeParse(c.req.query())
    if (!query.success) return c.json(invalidRegion, 400)
    const snapshot = await airportProvider.getAirports(REGIONS[query.data.region].dataBounds)
    c.header('Cache-Control', CHART_CACHE_CONTROL)
    return c.json(snapshot)
  })

  app.get('/weather', async (c) => {
    const query = RegionQuery.safeParse(c.req.query())
    if (!query.success) return c.json(invalidRegion, 400)
    const snapshot = await weatherProvider.getWeather(REGIONS[query.data.region].dataBounds)
    c.header('Cache-Control', WEATHER_CACHE_CONTROL)
    return c.json(snapshot)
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

  app.get('/tfrs', async (c) => {
    const query = RegionQuery.safeParse(c.req.query())
    if (!query.success) return c.json(invalidRegion, 400)
    const snapshot = await tfrProvider.getRestrictions(REGIONS[query.data.region].dataBounds)
    c.header('Cache-Control', TFR_CACHE_CONTROL)
    return c.json(snapshot)
  })

  app.get('/ceiling-evidence', async (c) => {
    const query = EvidenceQuery.safeParse(c.req.query())
    if (!query.success) {
      const regionOnly = RegionQuery.safeParse(c.req.query())
      return c.json(regionOnly.success ? invalidEvidenceWindow : invalidRegion, 400)
    }
    const window = query.data.window
    const windowEnd = Date.now()
    const windowMs = evidenceWindowMs(window)
    const windowStart = windowEnd - windowMs
    let aggregate: EvidenceAggregate
    try {
      aggregate =
        window === '24h'
          ? await evidenceStore.aggregate(windowStart, windowEnd)
          : await evidenceStore.aggregateDaily(window, windowEnd)
    } catch (cause) {
      throw new UpstreamError('evidence store unavailable', { cause })
    }
    const body = CeilingEvidence.parse({
      region: query.data.region,
      window,
      windowStart,
      windowEnd,
      minutesExpected: windowMs / 60_000,
      minutesCollected: aggregate.minutesCollected,
      passesQnh: aggregate.passesQnh,
      passesPressure: aggregate.passesPressure,
      qnhIcao: aggregate.qnhIcao,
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
