import { Hono } from 'hono'
import type { ApiError } from '@common/error.ts'
import type { HealthResponse } from '@common/health.ts'
import { fixtureTrafficProvider } from './providers/fixture/index.ts'

/** The HTTP app, kept separate from the Node listener so tests can call app.request(). */
export const app = new Hono().basePath('/api')

app.get('/health', (c) => {
  const body: HealthResponse = { status: 'ok', time: new Date().toISOString() }
  return c.json(body)
})

app.get('/traffic', async (c) => {
  return c.json(await fixtureTrafficProvider.getSnapshot())
})

app.notFound((c) => {
  const body: ApiError = { error: { code: 'not_found', message: `No route for ${c.req.method} ${c.req.path}` } }
  return c.json(body, 404)
})

app.onError((err, c) => {
  console.error(err)
  const body: ApiError = { error: { code: 'internal', message: 'Internal server error' } }
  return c.json(body, 500)
})
