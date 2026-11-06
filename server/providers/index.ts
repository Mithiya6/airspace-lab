import type { ServerEnv } from '../env.ts'
import { createAdsbLolProvider } from './adsblol/index.ts'
import type { AirspaceProvider } from './AirspaceProvider.ts'
import type { ElevationProvider } from './ElevationProvider.ts'
import { createFaaRestrictionProvider } from './faa-restrictions/index.ts'
import { createFaaTfrProvider } from './faa-tfr/index.ts'
import { fixtureElevationProvider } from './fixture/elevation.ts'
import { fixtureRestrictionProvider } from './fixture/restrictions.ts'
import { fixtureTfrProvider } from './fixture/tfrs.ts'
import { createOpenMeteoElevationProvider } from './open-meteo/index.ts'
import { createFaaAirspaceProvider } from './faa/index.ts'
import { fixtureAirspaceProvider } from './fixture/airspace.ts'
import { createFaaUasGridProvider } from './faa-uas/index.ts'
import { fixtureTrafficProvider } from './fixture/index.ts'
import { fixtureUasGridProvider } from './fixture/uas.ts'
import type { RestrictionProvider } from './RestrictionProvider.ts'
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

// Ground height belongs with the airspace data it is compared against, so the same switch covers it.
export function createElevationProvider(name: ServerEnv['AIRSPACE_PROVIDER']): ElevationProvider {
  return name === 'fixture' ? fixtureElevationProvider : createOpenMeteoElevationProvider()
}

// Stadiums, security areas and special-use airspace are FAA chart layers like Class B/C/D.
export function createRestrictionProvider(name: ServerEnv['AIRSPACE_PROVIDER']): RestrictionProvider {
  return name === 'fixture' ? fixtureRestrictionProvider : createFaaRestrictionProvider()
}

// TFRs come from another FAA site, but they are airspace data too, so the same switch covers them.
export function createTfrProvider(name: ServerEnv['AIRSPACE_PROVIDER']): RestrictionProvider {
  return name === 'fixture' ? fixtureTfrProvider : createFaaTfrProvider()
}
