import { useQuery } from '@tanstack/react-query'
import { getWeather, weatherKeys } from '../../api/weather.ts'
import { activeRegion } from '../../shared/config/region.ts'

const TWO_MINUTES_MS = 2 * 60 * 1000
const FIVE_MINUTES_MS = 5 * 60 * 1000

export function useWeather({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: weatherKeys.region(activeRegion.id),
    queryFn: ({ signal }) => getWeather(activeRegion.id, signal),
    staleTime: TWO_MINUTES_MS,
    refetchInterval: FIVE_MINUTES_MS,
    // TanStack Query already pauses intervals in a hidden tab; keep it explicit for weather.
    refetchIntervalInBackground: false,
    enabled,
  })
}
