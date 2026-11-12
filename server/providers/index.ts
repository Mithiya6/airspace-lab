import type { ServerEnv } from '../env.ts'
import { createAdsbLolProvider } from './adsblol/index.ts'
import type { AirportProvider } from './AirportProvider.ts'
import type { AirspaceProvider } from './AirspaceProvider.ts'
import type { ElevationProvider } from './ElevationProvider.ts'
import { createFaaRestrictionProvider } from './faa-restrictions/index.ts'
import { createFaaTfrProvider } from './faa-tfr/index.ts'
import { fixtureElevationProvider } from './fixture/elevation.ts'
import { fixtureRestrictionProvider } from './fixture/restrictions.ts'
import { fixtureTfrProvider } from './fixture/tfrs.ts'
import { createOpenMeteoElevationProvider } from './open-meteo/index.ts'
import { createAviationWeatherProvider } from './aviationweather/index.ts'
import { createFaaAirportProvider } from './faa-airports/index.ts'
import { createFaaAirspaceProvider } from './faa/index.ts'
import { fixtureAirportProvider } from './fixture/airports.ts'
import { fixtureWeatherProvider } from './fixture/weather.ts'
import { fixtureAirspaceProvider } from './fixture/airspace.ts'
import { createFaaUasGridProvider } from './faa-uas/index.ts'
import { fixtureTrafficProvider } from './fixture/index.ts'
import { fixtureUasGridProvider } from './fixture/uas.ts'
import type { RestrictionProvider } from './RestrictionProvider.ts'
import type { TrafficProvider } from './TrafficProvider.ts'
import type { UasGridProvider } from './UasGridProvider.ts'
import type { WeatherProvider } from './WeatherProvider.ts'

export function createTrafficProvider(name: ServerEnv['TRAFFIC_PROVIDER']): TrafficProvider {
  return name === 'fixture' ? fixtureTrafficProvider : createAdsbLolProvider()
}

export function createAirportProvider(name: ServerEnv['AIRSPACE_PROVIDER']): AirportProvider {
  return name === 'fixture' ? fixtureAirportProvider : createFaaAirportProvider()
}

export function createWeatherProvider(name: ServerEnv['AIRSPACE_PROVIDER']): WeatherProvider {
  return name === 'fixture' ? fixtureWeatherProvider : createAviationWeatherProvider()
}

export function createAirspaceProvider(name: ServerEnv['AIRSPACE_PROVIDER']): AirspaceProvider {
  return name === 'fixture' ? fixtureAirspaceProvider : createFaaAirspaceProvider()
}

export function createUasGridProvider(name: ServerEnv['AIRSPACE_PROVIDER']): UasGridProvider {
  return name === 'fixture' ? fixtureUasGridProvider : createFaaUasGridProvider()
}

export function createElevationProvider(name: ServerEnv['AIRSPACE_PROVIDER']): ElevationProvider {
  return name === 'fixture' ? fixtureElevationProvider : createOpenMeteoElevationProvider()
}

export function createRestrictionProvider(name: ServerEnv['AIRSPACE_PROVIDER']): RestrictionProvider {
  return name === 'fixture' ? fixtureRestrictionProvider : createFaaRestrictionProvider()
}

export function createTfrProvider(name: ServerEnv['AIRSPACE_PROVIDER']): RestrictionProvider {
  return name === 'fixture' ? fixtureTfrProvider : createFaaTfrProvider()
}
