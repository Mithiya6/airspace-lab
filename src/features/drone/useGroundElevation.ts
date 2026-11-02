import type { LngLat } from '@common/geo.ts'
import { useQuery } from '@tanstack/react-query'
import { elevationKeys, getElevation } from '../../api/elevation.ts'
import { activeRegion } from '../../shared/config/region.ts'

/**
 * The ground under a point. Terrain never changes, so an answer is kept for the whole visit. No retry:
 * the upstream already takes up to 20 s, and a second wait that long helps nobody.
 */
export function useGroundElevation(point: LngLat) {
  return useQuery({
    queryKey: elevationKeys.point(activeRegion.id, point),
    queryFn: ({ signal }) => getElevation(activeRegion.id, point, signal),
    staleTime: Infinity,
    retry: false,
  })
}
