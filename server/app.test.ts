import { TrafficSnapshot } from '@common/aircraft.ts'
import { AirportSnapshot } from '@common/airports.ts'
import { AirspaceSnapshot } from '@common/airspace.ts'
import { CeilingEvidence, EVIDENCE_WINDOW_MS, evidenceWindowMs } from '@common/ceilingEvidence.ts'
import { GroundElevation } from '@common/elevation.ts'
import { RestrictionSnapshot } from '@common/restrictions.ts'
import { UasGrid } from '@common/uas.ts'
import { WeatherSnapshot } from '@common/weather.ts'
import { ApiError } from '@common/error.ts'
import type { LngLat } from '@common/geo.ts'
import { HealthResponse } from '@common/health.ts'
import { describe, expect, it, vi } from 'vitest'
import { createApp } from './app.ts'
import { memoryStore } from './evidence/memoryStore.ts'
import type { AirspaceProvider } from './providers/AirspaceProvider.ts'
import { UpstreamError } from './providers/errors.ts'
import { fixtureAirportProvider } from './providers/fixture/airports.ts'
import { fixtureAirspaceProvider } from './providers/fixture/airspace.ts'
import { fixtureTrafficProvider } from './providers/fixture/index.ts'
import { fixtureElevationProvider } from './providers/fixture/elevation.ts'
import { fixtureRestrictionProvider } from './providers/fixture/restrictions.ts'
import { fixtureTfrProvider } from './providers/fixture/tfrs.ts'
import { fixtureUasGridProvider } from './providers/fixture/uas.ts'
import { fixtureWeatherProvider } from './providers/fixture/weather.ts'
import type { TrafficProvider } from './providers/TrafficProvider.ts'

const fixtures = {
  trafficProvider: fixtureTrafficProvider,
  airportProvider: fixtureAirportProvider,
  weatherProvider: fixtureWeatherProvider,
  airspaceProvider: fixtureAirspaceProvider,
  uasGridProvider: fixtureUasGridProvider,
  elevationProvider: fixtureElevationProvider,
  restrictionProvider: fixtureRestrictionProvider,
  tfrProvider: fixtureTfrProvider,
  evidenceStore: memoryStore(),
}
const app = createApp(fixtures)

function trafficWith(getSnapshot: TrafficProvider['getSnapshot']): TrafficProvider {
  return { ...fixtureTrafficProvider, getSnapshot }
}

function appWith(getSnapshot: TrafficProvider['getSnapshot']) {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  return createApp({ ...fixtures, trafficProvider: trafficWith(getSnapshot) })
}

describe('BFF', () => {
  it('GET /api/health returns a body matching the contract', async () => {
    const res = await app.request('/api/health')

    expect(res.status).toBe(200)
    expect(HealthResponse.safeParse(await res.json()).success).toBe(true)
  })

  it('GET /api/traffic returns a fixture snapshot matching the contract', async () => {
    const res = await app.request('/api/traffic?region=sfbay')
    const parsed = TrafficSnapshot.safeParse(await res.json())

    expect(res.status).toBe(200)
    expect(parsed.success).toBe(true)
    if (!parsed.success) return
    expect(parsed.data.source).toBe('fixture')
    expect(parsed.data.aircraft.length).toBeGreaterThan(0)
  })

  it('GET /api/traffic asks the provider for the region’s bounds', async () => {
    const getSnapshot = vi.fn(fixtureTrafficProvider.getSnapshot)
    await createApp({ ...fixtures, trafficProvider: trafficWith(getSnapshot) }).request('/api/traffic?region=sfbay')

    expect(getSnapshot).toHaveBeenCalledWith([
      [-123.2, 36.9],
      [-121.4, 38.4],
    ])
  })

  it('GET /api/airspace returns a fixture snapshot the browser may cache for an hour', async () => {
    const res = await app.request('/api/airspace?region=sfbay')
    const parsed = AirspaceSnapshot.safeParse(await res.json())

    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('public, max-age=3600')
    expect(parsed.success && parsed.data.zones.length).toBeGreaterThan(0)
  })

  it('GET /api/airports returns the fixture airports the browser may cache for an hour', async () => {
    const res = await app.request('/api/airports?region=sfbay')
    const parsed = AirportSnapshot.safeParse(await res.json())

    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('public, max-age=3600')
    expect(parsed.success && parsed.data.airports.map((airport) => airport.ident)).toEqual(['SFO', 'OAK', 'SJC', 'HAF', 'JMC'])
  })

  it('GET /api/weather returns the fixture METARs the browser may cache for two minutes', async () => {
    const res = await app.request('/api/weather?region=sfbay')
    const parsed = WeatherSnapshot.safeParse(await res.json())

    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('public, max-age=120')
    expect(parsed.success && parsed.data.metars.map((metar) => metar.icao)).toEqual(['KSFO', 'KOAK', 'KSJC', 'KHAF', 'KPAO', 'KHIO'])
  })

  it('GET /api/weather asks the provider for the region’s bounds', async () => {
    const getWeather = vi.fn(fixtureWeatherProvider.getWeather)
    await createApp({ ...fixtures, weatherProvider: { getWeather } }).request('/api/weather?region=sfbay')

    expect(getWeather).toHaveBeenCalledWith([
      [-123.2, 36.9],
      [-121.4, 38.4],
    ])
  })

  it('a weather upstream failure is a 502 without the cache header', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const failing = createApp({ ...fixtures, weatherProvider: { getWeather: () => Promise.reject(new UpstreamError('down')) } })
    const res = await failing.request('/api/weather?region=sfbay')

    expect(res.status).toBe(502)
    expect(res.headers.get('cache-control')).toBeNull()
    expect(ApiError.parse(await res.json()).error.code).toBe('upstream_unavailable')
  })

  it('an airports upstream failure is a 502 without the cache header', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const failing = createApp({ ...fixtures, airportProvider: { getAirports: () => Promise.reject(new UpstreamError('down')) } })
    const res = await failing.request('/api/airports?region=sfbay')

    expect(res.status).toBe(502)
    expect(res.headers.get('cache-control')).toBeNull()
  })

  it('GET /api/airspace asks the provider for the region’s bounds', async () => {
    const getSnapshot = vi.fn<AirspaceProvider['getSnapshot']>(fixtureAirspaceProvider.getSnapshot)
    await createApp({ ...fixtures, airspaceProvider: { getSnapshot } }).request('/api/airspace?region=sfbay')

    expect(getSnapshot).toHaveBeenCalledWith([
      [-123.2, 36.9],
      [-121.4, 38.4],
    ])
  })

  it('an airspace upstream failure is a 502 without the cache header', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const failing = createApp({ ...fixtures, airspaceProvider: { getSnapshot: () => Promise.reject(new UpstreamError('down')) } })
    const res = await failing.request('/api/airspace?region=sfbay')

    expect(res.status).toBe(502)
    expect(res.headers.get('cache-control')).toBeNull()
  })

  it('GET /api/uas-grid returns the fixture grid the browser may cache for an hour', async () => {
    const res = await app.request('/api/uas-grid?region=sfbay')
    const parsed = UasGrid.safeParse(await res.json())

    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('public, max-age=3600')
    expect(parsed.success && parsed.data.cells.length).toBeGreaterThan(0)
  })

  it('GET /api/restrictions returns the fixture restrictions for the region’s bounds, cached for an hour', async () => {
    const getRestrictions = vi.fn(fixtureRestrictionProvider.getRestrictions)
    const res = await createApp({ ...fixtures, restrictionProvider: { getRestrictions } }).request('/api/restrictions?region=sfbay')
    const parsed = RestrictionSnapshot.safeParse(await res.json())

    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('public, max-age=3600')
    expect(parsed.success && parsed.data.restrictions.map((r) => r.kind)).toEqual(['stadium', 'security', 'sua'])
    expect(getRestrictions).toHaveBeenCalledWith([
      [-123.2, 36.9],
      [-121.4, 38.4],
    ])
  })

  it('a restrictions upstream failure is a 502 without the cache header', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const failing = createApp({
      ...fixtures,
      restrictionProvider: { getRestrictions: () => Promise.reject(new UpstreamError('down')) },
    })
    const res = await failing.request('/api/restrictions?region=sfbay')

    expect(res.status).toBe(502)
    expect(res.headers.get('cache-control')).toBeNull()
  })

  it('GET /api/tfrs returns the TFRs for the region’s bounds, cached for five minutes', async () => {
    const getRestrictions = vi.fn(fixtureTfrProvider.getRestrictions)
    const res = await createApp({ ...fixtures, tfrProvider: { getRestrictions } }).request('/api/tfrs?region=sfbay')
    const parsed = RestrictionSnapshot.safeParse(await res.json())

    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('public, max-age=300')
    expect(parsed.success && parsed.data.restrictions).toEqual([])
    expect(getRestrictions).toHaveBeenCalledWith([
      [-123.2, 36.9],
      [-121.4, 38.4],
    ])
  })

  it('a TFR feed failure is a 502, never an empty list', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const failing = createApp({ ...fixtures, tfrProvider: { getRestrictions: () => Promise.reject(new UpstreamError('down')) } })
    const res = await failing.request('/api/tfrs?region=sfbay')

    expect(res.status).toBe(502)
    expect(res.headers.get('cache-control')).toBeNull()
    expect(ApiError.safeParse(await res.json()).success).toBe(true)
  })

  it('GET /api/tfrs rejects an unknown region', async () => {
    expect((await app.request('/api/tfrs?region=mars')).status).toBe(400)
  })

  it('GET /api/elevation returns the ground at a point inside the region, cached for a day', async () => {
    const res = await app.request('/api/elevation?region=sfbay&lng=-122.0921&lat=37.6538')
    const parsed = GroundElevation.safeParse(await res.json())

    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('public, max-age=86400')
    expect(parsed.success && parsed.data.position).toEqual([-122.092, 37.654])
  })

  it.each([
    '/api/elevation?region=sfbay',
    '/api/elevation?region=sfbay&lng=abc&lat=37.6',
    '/api/elevation?region=sfbay&lng=-74.0&lat=40.7',
    '/api/elevation?region=mars&lng=-122.1&lat=37.6',
  ])('%s is a 400 invalid_query', async (path) => {
    const res = await app.request(path)

    expect(res.status).toBe(400)
    expect(ApiError.parse(await res.json()).error.code).toBe('invalid_query')
  })

  it('GET /api/ceiling-evidence matches the contract for the last 24 hours', async () => {
    const before = Date.now()
    const res = await app.request('/api/ceiling-evidence?region=sfbay')
    const after = Date.now()
    const parsed = CeilingEvidence.safeParse(await res.json())

    expect(res.status).toBe(200)
    expect(parsed.success).toBe(true)
    if (!parsed.success) return
    expect(parsed.data.region).toBe('sfbay')
    expect(parsed.data.window).toBe('24h')
    expect(parsed.data.minutesExpected).toBe(EVIDENCE_WINDOW_MS / 60_000)
    expect(parsed.data.minutesCollected).toBe(0)
    expect(parsed.data.cells).toEqual([])
    expect(parsed.data.windowEnd - parsed.data.windowStart).toBe(EVIDENCE_WINDOW_MS)
    expect(parsed.data.windowEnd).toBeGreaterThanOrEqual(before)
    expect(parsed.data.windowEnd).toBeLessThanOrEqual(after)
  })

  it('GET /api/ceiling-evidence reports successful minutes and the low passes inside them', async () => {
    const evidenceStore = memoryStore()
    const corner: LngLat = [-122.25835, 37.50834]
    const inside: LngLat = [-122.25418226, 37.51250615]
    const observedAt = Date.now() - 60_000
    await evidenceStore.upsertCells([{ southWest: corner, ceilingAglM: 100, groundMslM: 10, nearAirport: null }])
    await evidenceStore.saveRun(
      {
        runAt: observedAt,
        ok: true,
        aircraft: 1,
        stored: 1,
        error: null,
        altimeterPa: null,
        altimeterIcao: null,
      },
      [{ observedAt, icao24: 'abc123', position: inside, altitudeM: 200, altitudeQnhM: null }],
    )
    await evidenceStore.saveRun(
      {
        runAt: observedAt - 60_000,
        ok: false,
        aircraft: 0,
        stored: 0,
        error: 'traffic fetch failed',
        altimeterPa: null,
        altimeterIcao: null,
      },
      [],
    )

    const res = await createApp({ ...fixtures, evidenceStore }).request('/api/ceiling-evidence?region=sfbay')
    const parsed = CeilingEvidence.safeParse(await res.json())

    expect(res.status).toBe(200)
    expect(parsed.success).toBe(true)
    if (!parsed.success) return
    expect(parsed.data.minutesExpected).toBe(24 * 60)
    expect(parsed.data.minutesCollected).toBe(1)
    expect(parsed.data.cells).toHaveLength(1)
    expect(parsed.data.cells[0]).toMatchObject({
      southWest: corner,
      ceilingAglM: 100,
      passes: 1,
      surfacePasses: 0,
      otherPasses: 1,
      aircraft: 1,
      lowestAglM: 190,
      nearAirport: null,
    })
  })

  it('GET /api/ceiling-evidence?window=7d reads the daily roll-up', async () => {
    const evidenceStore = memoryStore()
    const corner: LngLat = [-122.25835, 37.50834]
    const inside: LngLat = [-122.25418226, 37.51250615]
    const dayStart = Date.UTC(2026, 10, 14)
    await evidenceStore.upsertCells([{ southWest: corner, ceilingAglM: 100, groundMslM: 10, nearAirport: null }])
    await evidenceStore.saveRun(
      {
        runAt: dayStart + 60_000,
        ok: true,
        aircraft: 1,
        stored: 1,
        error: null,
        altimeterPa: null,
        altimeterIcao: null,
      },
      [
        {
          icao24: 'abc123',
          observedAt: dayStart + 60_000,
          altitudeM: 200,
          position: inside,
          altitudeQnhM: null,
        },
      ],
    )
    await evidenceStore.rollUpDay('2026-11-14')

    const now = Date.UTC(2026, 10, 15, 12)
    vi.spyOn(Date, 'now').mockReturnValue(now)
    const res = await createApp({ ...fixtures, evidenceStore }).request('/api/ceiling-evidence?region=sfbay&window=7d')
    const parsed = CeilingEvidence.safeParse(await res.json())

    expect(res.status).toBe(200)
    expect(parsed.success).toBe(true)
    if (!parsed.success) return
    expect(parsed.data.window).toBe('7d')
    expect(parsed.data.minutesExpected).toBe(evidenceWindowMs('7d') / 60_000)
    expect(parsed.data.minutesCollected).toBe(1)
    expect(parsed.data.cells).toHaveLength(1)
  })

  it('rejects an unknown ceiling-evidence window', async () => {
    const res = await app.request('/api/ceiling-evidence?region=sfbay&window=3d')
    expect(res.status).toBe(400)
    expect(ApiError.parse(await res.json()).error.code).toBe('invalid_query')
  })

  it('a ceiling-evidence store failure is a 502 upstream_unavailable', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const evidenceStore = {
      ...memoryStore(),
      aggregate: () => Promise.reject(new Error('D1 is down')),
    }
    const res = await createApp({ ...fixtures, evidenceStore }).request('/api/ceiling-evidence?region=sfbay')

    expect(res.status).toBe(502)
    expect(ApiError.parse(await res.json()).error.code).toBe('upstream_unavailable')
  })

  it.each(['/api/traffic', '/api/traffic?region=mars', '/api/airports', '/api/airports?region=mars', '/api/weather', '/api/weather?region=mars', '/api/airspace', '/api/airspace?region=mars', '/api/uas-grid?region=mars', '/api/restrictions?region=mars', '/api/ceiling-evidence', '/api/ceiling-evidence?region=mars'])('%s is a 400 invalid_query', async (path) => {
    const res = await app.request(path)

    expect(res.status).toBe(400)
    expect(ApiError.parse(await res.json()).error.code).toBe('invalid_query')
  })

  it('an upstream failure is a 502 upstream_unavailable', async () => {
    const res = await appWith(() => Promise.reject(new UpstreamError('down'))).request('/api/traffic?region=sfbay')

    expect(res.status).toBe(502)
    expect(ApiError.parse(await res.json()).error.code).toBe('upstream_unavailable')
  })

  it('any other failure is a 500 internal that leaks no details', async () => {
    const res = await appWith(() => Promise.reject(new Error('secret detail'))).request('/api/traffic?region=sfbay')
    const body = ApiError.parse(await res.json())

    expect(res.status).toBe(500)
    expect(body.error.code).toBe('internal')
    expect(body.error.message).not.toContain('secret')
  })

  it.each(['/api/health', '/api/nope'])('%s sends security headers', async (path) => {
    const res = await app.request(path)

    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
    expect(res.headers.get('content-security-policy')).toBe("default-src 'none'; frame-ancestors 'none'")
  })

  it('asks the rate limiter with the client IP and lets allowed requests through', async () => {
    const rateLimit = vi.fn(() => Promise.resolve(true))
    const res = await createApp({ ...fixtures, rateLimit }).request('/api/health', {
      headers: { 'cf-connecting-ip': '203.0.113.7' },
    })

    expect(res.status).toBe(200)
    expect(rateLimit).toHaveBeenCalledWith('203.0.113.7')
  })

  it('a client over the limit gets a 429 rate_limited with Retry-After', async () => {
    const getSnapshot = vi.fn(fixtureTrafficProvider.getSnapshot)
    const limited = createApp({ ...fixtures, trafficProvider: trafficWith(getSnapshot), rateLimit: () => Promise.resolve(false) })
    const res = await limited.request('/api/traffic?region=sfbay')

    expect(res.status).toBe(429)
    expect(res.headers.get('retry-after')).toBe('60')
    expect(ApiError.parse(await res.json()).error.code).toBe('rate_limited')
    expect(getSnapshot).not.toHaveBeenCalled()
  })

  it('unknown routes return a 404 ApiError', async () => {
    const res = await app.request('/api/nope')

    expect(res.status).toBe(404)
    expect(ApiError.parse(await res.json()).error.code).toBe('not_found')
  })
})
