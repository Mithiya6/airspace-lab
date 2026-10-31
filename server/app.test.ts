import { TrafficSnapshot } from '@common/aircraft.ts'
import { ApiError } from '@common/error.ts'
import { HealthResponse } from '@common/health.ts'
import { describe, expect, it } from 'vitest'
import { app } from './app.ts'

describe('BFF', () => {
  it('GET /api/health returns a body matching the contract', async () => {
    const res = await app.request('/api/health')

    expect(res.status).toBe(200)
    expect(HealthResponse.safeParse(await res.json()).success).toBe(true)
  })

  it('GET /api/traffic returns a fixture snapshot matching the contract', async () => {
    const res = await app.request('/api/traffic')
    const parsed = TrafficSnapshot.safeParse(await res.json())

    expect(res.status).toBe(200)
    expect(parsed.success).toBe(true)
    if (!parsed.success) return
    expect(parsed.data.source).toBe('fixture')
    expect(parsed.data.aircraft.length).toBeGreaterThan(0)
  })

  it('unknown routes return a 404 ApiError', async () => {
    const res = await app.request('/api/nope')

    expect(res.status).toBe(404)
    expect(ApiError.parse(await res.json()).error.code).toBe('not_found')
  })
})
