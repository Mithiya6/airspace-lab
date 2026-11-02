import type { ServerEnv } from '../env.ts'
import { createAdsbLolProvider } from './adsblol/index.ts'
import { fixtureTrafficProvider } from './fixture/index.ts'
import type { TrafficProvider } from './TrafficProvider.ts'

export function createTrafficProvider(name: ServerEnv['TRAFFIC_PROVIDER']): TrafficProvider {
  return name === 'fixture' ? fixtureTrafficProvider : createAdsbLolProvider()
}
