import { AirspaceSnapshot } from '@common/airspace.ts'
import type { RegionId } from '@common/regions.ts'
import { apiFetch } from './client.ts'

export const airspaceKeys = {
  all: ['airspace'] as const,
  region: (region: RegionId) => [...airspaceKeys.all, region] as const,
}

export function getAirspace(region: RegionId, signal: AbortSignal): Promise<AirspaceSnapshot> {
  const query = new URLSearchParams({ region })
  return apiFetch(`/api/airspace?${query}`, AirspaceSnapshot, { signal })
}
