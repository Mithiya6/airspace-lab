import { env } from 'cloudflare:workers'
import { createApp } from './app.ts'
import { parseServerEnv } from './env.ts'
import { d1Store } from './evidence/d1Store.ts'
import {
  createAirportProvider,
  createAirspaceProvider,
  createElevationProvider,
  createRestrictionProvider,
  createTfrProvider,
  createTrafficProvider,
  createUasGridProvider,
  createWeatherProvider,
} from './providers/index.ts'

const config = parseServerEnv({ TRAFFIC_PROVIDER: env.TRAFFIC_PROVIDER, AIRSPACE_PROVIDER: env.AIRSPACE_PROVIDER })
const trafficProvider = createTrafficProvider(config.TRAFFIC_PROVIDER)
const weatherProvider = createWeatherProvider(config.AIRSPACE_PROVIDER)

const app = createApp({
  trafficProvider,
  airportProvider: createAirportProvider(config.AIRSPACE_PROVIDER),
  weatherProvider,
  airspaceProvider: createAirspaceProvider(config.AIRSPACE_PROVIDER),
  uasGridProvider: createUasGridProvider(config.AIRSPACE_PROVIDER),
  elevationProvider: createElevationProvider(config.AIRSPACE_PROVIDER),
  restrictionProvider: createRestrictionProvider(config.AIRSPACE_PROVIDER),
  tfrProvider: createTfrProvider(config.AIRSPACE_PROVIDER),
  evidenceStore: d1Store(env.EVIDENCE_DB),
  rateLimit: async (key) => (await env.API_RATE_LIMITER.limit({ key })).success,
  sharedCache: {
    get: (key) => env.API_CACHE.get(key),
    put: (key, value, ttlSeconds) => env.API_CACHE.put(key, value, { expirationTtl: ttlSeconds }),
  },
})

export default {
  fetch: app.fetch.bind(app),
}
