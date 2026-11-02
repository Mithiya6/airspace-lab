import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { parseServerEnv } from './env.ts'
import { createTrafficProvider } from './providers/index.ts'

const env = parseServerEnv(process.env)
const app = createApp({ trafficProvider: createTrafficProvider(env.TRAFFIC_PROVIDER) })

serve({ fetch: app.fetch, port: env.BFF_PORT }, (info) => {
  console.log(`BFF listening on http://localhost:${info.port}/api (traffic: ${env.TRAFFIC_PROVIDER})`)
})
