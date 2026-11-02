import type { ServerEnv } from '../env.ts'
import { createAdsbLolProvider } from './adsblol/index.ts'
import type { AirspaceProvider } from './AirspaceProvider.ts'
import { createFaaAirspaceProvider } from './faa/index.ts'
import { fixtureAirspaceProvider } from './fixture/airspace.ts'
import { createFaaUasGridProvider } from './faa-uas/index.ts'
import { fixtureTrafficProvider } from './fixture/index.ts'
import { fixtureUasGridProvider } from './fixture/uas.ts'
import type { TrafficProvider } from './TrafficProvider.ts'
import type { UasGridProvider } from './UasGridProvider.ts'

export function createTrafficProvider(name: ServerEnv['TRAFFIC_PROVIDER']): TrafficProvider {
  return name === 'fixture' ? fixtureTrafficProvider : createAdsbLolProvider()
}

export function createAirspaceProvider(name: ServerEnv['AIRSPACE_PROVIDER']): AirspaceProvider {
  return name === 'fixture' ? fixtureAirspaceProvider : createFaaAirspaceProvider()
}

// The drone grid is FAA airspace data too, so AIRSPACE_PROVIDER switches both: offline means offline.
export function createUasGridProvider(name: ServerEnv['AIRSPACE_PROVIDER']): UasGridProvider {
  return name === 'fixture' ? fixtureUasGridProvider : createFaaUasGridProvider()
}
