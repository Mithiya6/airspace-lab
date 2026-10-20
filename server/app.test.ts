// @vitest-environment node
import { ApiError } from '@contracts/error.ts'
import { HealthResponse } from '@contracts/health.ts'
import { describe, expect, it } from 'vitest'
import { app } from './app.ts'

describe('BFF', () => {
  it('GET /api/health returns a body matching the contract', async () => {
    const res = await app.request('/api/health')

    expect(res.status).toBe(200)
    expect(HealthResponse.safeParse(await res.json()).success).toBe(true)
  })

  it('unknown routes return a 404 ApiError', async () => {
    const res = await app.request('/api/nope')

    expect(res.status).toBe(404)
    expect(ApiError.parse(await res.json()).error.code).toBe('not_found')
  })
})
