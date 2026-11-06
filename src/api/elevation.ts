import { GroundElevation, roundToElevationGrid } from '@common/elevation.ts'
import type { LngLat } from '@common/geo.ts'
import type { RegionId } from '@common/regions.ts'
import { apiFetch } from './client.ts'

export const elevationKeys = {
  all: ['elevation'] as const,
  // Keyed by the rounded point, like the server cache, so nearby clicks share one answer here too.
  point: (region: RegionId, [lng, lat]: LngLat) =>
    [...elevationKeys.all, region, roundToElevationGrid(lng), roundToElevationGrid(lat)] as const,
}

export function getElevation(region: RegionId, [lng, lat]: LngLat, signal: AbortSignal): Promise<GroundElevation> {
  const query = new URLSearchParams({ region, lng: String(lng), lat: String(lat) })
  return apiFetch(`/api/elevation?${query}`, GroundElevation, { signal })
}
