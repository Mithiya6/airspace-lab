import { Hono } from 'hono'
import type { ApiError } from '@common/error.ts'
import type { HealthResponse } from '@common/health.ts'
import { REGION_IDS, REGIONS } from '@common/regions.ts'
import { z } from 'zod'
import { type TrafficProvider, UpstreamError } from './providers/TrafficProvider.ts'

type AppDeps = {
  trafficProvider: TrafficProvider
}

// A known region id, not a free bbox, so a client can never ask for the whole world.
const TrafficQuery = z.object({ region: z.enum(REGION_IDS) })

export function createApp({ trafficProvider }: AppDeps) {
  const app = new Hono().basePath('/api')

  app.get('/health', (c) => {
    const body: HealthResponse = { status: 'ok', time: new Date().toISOString() }
    return c.json(body)
  })

  app.get('/traffic', async (c) => {
    const query = TrafficQuery.safeParse(c.req.query())
    if (!query.success) {
      const body: ApiError = {
        error: { code: 'invalid_query', message: `region must be one of: ${REGION_IDS.join(', ')}` },
      }
      return c.json(body, 400)
    }
    return c.json(await trafficProvider.getSnapshot(REGIONS[query.data.region].dataBounds))
  })

  app.notFound((c) => {
    const body: ApiError = { error: { code: 'not_found', message: `No route for ${c.req.method} ${c.req.path}` } }
    return c.json(body, 404)
  })

  app.onError((err, c) => {
    console.error(err)
    if (err instanceof UpstreamError) {
      const body: ApiError = { error: { code: 'upstream_unavailable', message: 'Traffic source is unavailable' } }
      return c.json(body, 502)
    }
    const body: ApiError = { error: { code: 'internal', message: 'Internal server error' } }
    return c.json(body, 500)
  })

  return app
}
