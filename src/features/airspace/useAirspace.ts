import { useQuery } from '@tanstack/react-query'
import { airspaceKeys, getAirspace } from '../../api/airspace.ts'
import { activeRegion } from '../../shared/config/region.ts'

const HOUR_MS = 60 * 60 * 1000

// Airspace changes every eight weeks, so there is no polling: one fetch per visit, fresh for an hour.
export function useAirspace() {
  return useQuery({
    queryKey: airspaceKeys.region(activeRegion.id),
    queryFn: ({ signal }) => getAirspace(activeRegion.id, signal),
    staleTime: HOUR_MS,
  })
}
