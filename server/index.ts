import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { env } from './env.ts'
import { createAdsbLolProvider } from './providers/adsblol/index.ts'
import { fixtureTrafficProvider } from './providers/fixture/index.ts'

const app = createApp({
  trafficProvider: env.TRAFFIC_PROVIDER === 'fixture' ? fixtureTrafficProvider : createAdsbLolProvider(),
})

serve({ fetch: app.fetch, port: env.BFF_PORT }, (info) => {
  console.log(`BFF listening on http://localhost:${info.port}/api (traffic: ${env.TRAFFIC_PROVIDER})`)
})
