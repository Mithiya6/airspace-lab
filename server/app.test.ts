import { TrafficSnapshot } from '@common/aircraft.ts'
import { ApiError } from '@common/error.ts'
import { HealthResponse } from '@common/health.ts'
import { describe, expect, it, vi } from 'vitest'
import { createApp } from './app.ts'
import { fixtureTrafficProvider } from './providers/fixture/index.ts'
import { type TrafficProvider, UpstreamError } from './providers/TrafficProvider.ts'

const app = createApp({ trafficProvider: fixtureTrafficProvider })

function appWith(getSnapshot: TrafficProvider['getSnapshot']) {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  return createApp({ trafficProvider: { getSnapshot } })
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
    await createApp({ trafficProvider: { getSnapshot } }).request('/api/traffic?region=sfbay')

    expect(getSnapshot).toHaveBeenCalledWith([
      [-123.2, 36.9],
      [-121.4, 38.4],
    ])
  })

  it.each(['/api/traffic', '/api/traffic?region=mars'])('%s is a 400 invalid_query', async (path) => {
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
    const res = await createApp({ trafficProvider: fixtureTrafficProvider, rateLimit }).request('/api/health', {
      headers: { 'cf-connecting-ip': '203.0.113.7' },
    })

    expect(res.status).toBe(200)
    expect(rateLimit).toHaveBeenCalledWith('203.0.113.7')
  })

  it('a client over the limit gets a 429 rate_limited with Retry-After', async () => {
    const getSnapshot = vi.fn(fixtureTrafficProvider.getSnapshot)
    const limited = createApp({ trafficProvider: { getSnapshot }, rateLimit: () => Promise.resolve(false) })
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
