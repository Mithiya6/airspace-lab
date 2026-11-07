import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { parseServerEnv } from './env.ts'
import { seedFixtureEvidence } from './evidence/fixtureEvidence.ts'
import { memoryStore } from './evidence/memoryStore.ts'
import {
  createAirspaceProvider,
  createElevationProvider,
  createRestrictionProvider,
  createTfrProvider,
  createTrafficProvider,
  createUasGridProvider,
} from './providers/index.ts'

const env = parseServerEnv(process.env)
const evidenceStore = memoryStore()
// Offline demo only. Live dev starts empty and fills from the worker's D1 after a deploy.
if (env.AIRSPACE_PROVIDER === 'fixture') await seedFixtureEvidence(evidenceStore)

const app = createApp({
  trafficProvider: createTrafficProvider(env.TRAFFIC_PROVIDER),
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
