import { AirportSnapshot } from '@common/airports.ts'
import type { RegionId } from '@common/regions.ts'
import { apiFetch } from './client.ts'

export const airportKeys = {
  all: ['airports'] as const,
  region: (region: RegionId) => [...airportKeys.all, region] as const,
}

export function getAirports(region: RegionId, signal: AbortSignal): Promise<AirportSnapshot> {
  const query = new URLSearchParams({ region })
  return apiFetch(`/api/airports?${query}`, AirportSnapshot, { signal })
}
