import { env } from 'cloudflare:workers'
import { createApp } from './app.ts'
import { parseServerEnv } from './env.ts'
import { createTrafficProvider } from './providers/index.ts'

const config = parseServerEnv({ TRAFFIC_PROVIDER: env.TRAFFIC_PROVIDER })

export default createApp({
  trafficProvider: createTrafficProvider(config.TRAFFIC_PROVIDER),
  rateLimit: async (key) => (await env.API_RATE_LIMITER.limit({ key })).success,
})
