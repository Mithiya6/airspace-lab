import { CELL_INDEX_KEY, COLLECT_MAX_MSL_M } from '@common/ceilingEvidence.ts'
import { REGIONS } from '@common/regions.ts'
import { env } from 'cloudflare:workers'
import { createApp } from './app.ts'
import { parseServerEnv } from './env.ts'
import { createAltimeterSource } from './evidence/altimeter.ts'
import { collectEvidence } from './evidence/collect.ts'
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
const evidenceStore = d1Store(env.EVIDENCE_DB)
const bayBounds = REGIONS.sfbay.dataBounds
const getAltimeter = createAltimeterSource({
  bounds: bayBounds,
  getWeather: () => weatherProvider.getWeather(bayBounds),
  cache: {
    get: (key) => env.API_CACHE.get(key),
    put: (key, value, ttlSeconds) => env.API_CACHE.put(key, value, { expirationTtl: ttlSeconds }),
  },
})

const app = createApp({
  trafficProvider,
  airportProvider: createAirportProvider(config.AIRSPACE_PROVIDER),
  weatherProvider,
  airspaceProvider: createAirspaceProvider(config.AIRSPACE_PROVIDER),
  uasGridProvider: createUasGridProvider(config.AIRSPACE_PROVIDER),
  elevationProvider: createElevationProvider(config.AIRSPACE_PROVIDER),
  restrictionProvider: createRestrictionProvider(config.AIRSPACE_PROVIDER),
  tfrProvider: createTfrProvider(config.AIRSPACE_PROVIDER),
  evidenceStore,
  rateLimit: async (key) => (await env.API_RATE_LIMITER.limit({ key })).success,
  sharedCache: {
    get: (key) => env.API_CACHE.get(key),
    put: (key, value, ttlSeconds) => env.API_CACHE.put(key, value, { expirationTtl: ttlSeconds }),
  },
})

async function scheduled(controller: ScheduledController): Promise<void> {
  await collectEvidence({
    store: evidenceStore,
    bounds: bayBounds,
    runAt: controller.scheduledTime,
    // getLowTraffic drops high aircraft before zod. Validating the whole feed exceeds the free-plan CPU limit.
    getSnapshot: () => trafficProvider.getLowTraffic(bayBounds, COLLECT_MAX_MSL_M),
    getAltimeter,
    readCellIndex: () => env.API_CACHE.get(CELL_INDEX_KEY),
  })
}

export default {
  fetch: app.fetch.bind(app),
  scheduled,
}
