import type { LngLat } from '@common/geo.ts'
import { useQuery } from '@tanstack/react-query'
import { elevationKeys, getElevation } from '../../api/elevation.ts'
import { activeRegion } from '../../shared/config/region.ts'

/** Ground height at a point. Terrain does not change, so one answer lasts the visit. No retry. */
export function useGroundElevation(point: LngLat, { enabled }: { enabled: boolean }) {
  return useQuery({
    queryKey: elevationKeys.point(activeRegion.id, point),
    queryFn: ({ signal }) => getElevation(activeRegion.id, point, signal),
    staleTime: Infinity,
    retry: false,
    enabled,
  })
}
