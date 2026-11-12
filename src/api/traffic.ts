import { TrafficSnapshot } from '@common/aircraft.ts'
import type { RegionId } from '@common/regions.ts'
import { apiFetch } from './client.ts'

export const trafficKeys = {
  all: ['traffic'] as const,
  region: (region: RegionId) => [...trafficKeys.all, region] as const,
}

export function getTraffic(region: RegionId, signal: AbortSignal): Promise<TrafficSnapshot> {
  const query = new URLSearchParams({ region })
  return apiFetch(`/api/traffic?${query}`, TrafficSnapshot, { signal })
}
