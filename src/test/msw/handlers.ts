import type { HealthResponse } from '@contracts/health.ts'
import { http, HttpResponse } from 'msw'

/** Default happy-path handlers. Override per test with server.use(...). */
export const handlers = [
  http.get('*/api/health', () =>
    HttpResponse.json<HealthResponse>({ status: 'ok', time: '2026-01-01T00:00:00.000Z' }),
  ),
]
