import { TrafficSnapshot } from '@common/aircraft.ts'
import { AirspaceSnapshot } from '@common/airspace.ts'
import { GroundElevation } from '@common/elevation.ts'
import { RestrictionSnapshot } from '@common/restrictions.ts'
import { UasGrid } from '@common/uas.ts'
import { ApiError } from '@common/error.ts'
import { HealthResponse } from '@common/health.ts'
import { describe, expect, it, vi } from 'vitest'
import { createApp } from './app.ts'
import type { AirspaceProvider } from './providers/AirspaceProvider.ts'
import { UpstreamError } from './providers/errors.ts'
import { fixtureAirspaceProvider } from './providers/fixture/airspace.ts'
import { fixtureTrafficProvider } from './providers/fixture/index.ts'
import { fixtureElevationProvider } from './providers/fixture/elevation.ts'
import { fixtureRestrictionProvider } from './providers/fixture/restrictions.ts'
import { fixtureTfrProvider } from './providers/fixture/tfrs.ts'
import { fixtureUasGridProvider } from './providers/fixture/uas.ts'
import type { TrafficProvider } from './providers/TrafficProvider.ts'

const fixtures = {
  trafficProvider: fixtureTrafficProvider,
  airspaceProvider: fixtureAirspaceProvider,
  uasGridProvider: fixtureUasGridProvider,
  elevationProvider: fixtureElevationProvider,
  restrictionProvider: fixtureRestrictionProvider,
  tfrProvider: fixtureTfrProvider,
}
const app = createApp(fixtures)

function appWith(getSnapshot: TrafficProvider['getSnapshot']) {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  return createApp({ ...fixtures, trafficProvider: { getSnapshot } })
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
    await createApp({ ...fixtures, trafficProvider: { getSnapshot } }).request('/api/traffic?region=sfbay')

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

  it.each(['/api/traffic', '/api/traffic?region=mars', '/api/airspace', '/api/airspace?region=mars', '/api/uas-grid?region=mars', '/api/restrictions?region=mars'])('%s is a 400 invalid_query', async (path) => {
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
    const limited = createApp({ ...fixtures, trafficProvider: { getSnapshot }, rateLimit: () => Promise.resolve(false) })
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
