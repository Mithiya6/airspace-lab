import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { parseServerEnv } from './env.ts'
import { seedFixtureEvidence } from './evidence/fixtureEvidence.ts'
import { memoryStore } from './evidence/memoryStore.ts'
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

const env = parseServerEnv(process.env)
const evidenceStore = memoryStore()
if (env.AIRSPACE_PROVIDER === 'fixture') await seedFixtureEvidence(evidenceStore)

const app = createApp({
  trafficProvider: createTrafficProvider(env.TRAFFIC_PROVIDER),
  airportProvider: createAirportProvider(env.AIRSPACE_PROVIDER),
  weatherProvider: createWeatherProvider(env.AIRSPACE_PROVIDER),
  airspaceProvider: createAirspaceProvider(env.AIRSPACE_PROVIDER),
  uasGridProvider: createUasGridProvider(env.AIRSPACE_PROVIDER),
  elevationProvider: createElevationProvider(env.AIRSPACE_PROVIDER),
  restrictionProvider: createRestrictionProvider(env.AIRSPACE_PROVIDER),
  tfrProvider: createTfrProvider(env.AIRSPACE_PROVIDER),
  evidenceStore,
})

serve({ fetch: app.fetch, port: env.BFF_PORT }, (info) => {
  console.log(
    `BFF listening on http://localhost:${info.port}/api (traffic: ${env.TRAFFIC_PROVIDER}, airspace: ${env.AIRSPACE_PROVIDER})`,
  )
})
