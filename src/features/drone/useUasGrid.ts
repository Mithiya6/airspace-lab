import { useQuery } from '@tanstack/react-query'
import { getUasGrid, uasGridKeys } from '../../api/uasGrid.ts'
import { activeRegion } from '../../shared/config/region.ts'

const HOUR_MS = 60 * 60 * 1000

/**
 * The FAA drone grid for the active region. About 180 KB, so it loads only once something needs it
 * (the map layer switched on, or a drone check); after that it stays fresh for an hour, with no polling.
 */
export function useUasGrid({ enabled }: { enabled: boolean }) {
  return useQuery({
    queryKey: uasGridKeys.region(activeRegion.id),
    queryFn: ({ signal }) => getUasGrid(activeRegion.id, signal),
    staleTime: HOUR_MS,
    enabled,
  })
}
