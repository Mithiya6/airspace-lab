import { useQuery } from '@tanstack/react-query'
import { airportKeys, getAirports } from '../../api/airports.ts'
import { activeRegion } from '../../shared/config/region.ts'

const HOUR_MS = 60 * 60 * 1000

export function useAirports({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: airportKeys.region(activeRegion.id),
    queryFn: ({ signal }) => getAirports(activeRegion.id, signal),
    staleTime: HOUR_MS,
    enabled,
  })
}
