import { serve } from '@hono/node-server'
import { app } from './app.ts'
import { env } from './env.ts'

serve({ fetch: app.fetch, port: env.BFF_PORT }, (info) => {
  console.log(`BFF listening on http://localhost:${info.port}/api`)
})
