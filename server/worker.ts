import { env } from 'cloudflare:workers'
import { createApp } from './app.ts'
import { parseServerEnv } from './env.ts'
import {
  createAirspaceProvider,
  createElevationProvider,
  createRestrictionProvider,
  createTfrProvider,
  createTrafficProvider,
  createUasGridProvider,
} from './providers/index.ts'

const config = parseServerEnv({ TRAFFIC_PROVIDER: env.TRAFFIC_PROVIDER, AIRSPACE_PROVIDER: env.AIRSPACE_PROVIDER })

export default createApp({
  trafficProvider: createTrafficProvider(config.TRAFFIC_PROVIDER),
  airspaceProvider: createAirspaceProvider(config.AIRSPACE_PROVIDER),
  uasGridProvider: createUasGridProvider(config.AIRSPACE_PROVIDER),
  elevationProvider: createElevationProvider(config.AIRSPACE_PROVIDER),
  restrictionProvider: createRestrictionProvider(config.AIRSPACE_PROVIDER),
  tfrProvider: createTfrProvider(config.AIRSPACE_PROVIDER),
  rateLimit: async (key) => (await env.API_RATE_LIMITER.limit({ key })).success,
})
