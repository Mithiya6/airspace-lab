import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getTraffic, trafficKeys } from '../../api/traffic.ts'
import { activeRegion } from '../../shared/config/region.ts'

export function useTraffic() {
  return useQuery({
    queryKey: trafficKeys.region(activeRegion.id),
    queryFn: ({ signal }) => getTraffic(activeRegion.id, signal),
    refetchInterval: 10_000,
    placeholderData: keepPreviousData,
  })
}
