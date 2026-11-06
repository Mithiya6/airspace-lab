import { useQuery } from '@tanstack/react-query'
import { getUasGrid, uasGridKeys } from '../../api/uasGrid.ts'
import { activeRegion } from '../../shared/config/region.ts'

const HOUR_MS = 60 * 60 * 1000

/** FAA drone grid. Loaded only when the layer or a check needs it; stays fresh for an hour. */
export function useUasGrid({ enabled }: { enabled: boolean }) {
  return useQuery({
    queryKey: uasGridKeys.region(activeRegion.id),
    queryFn: ({ signal }) => getUasGrid(activeRegion.id, signal),
    staleTime: HOUR_MS,
    enabled,
  })
}
