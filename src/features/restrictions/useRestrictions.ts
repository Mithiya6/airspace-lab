import { useQuery } from '@tanstack/react-query'
import { getRestrictions, getTfrs, restrictionKeys, tfrKeys } from '../../api/restrictions.ts'
import { activeRegion } from '../../shared/config/region.ts'

const HOUR_MS = 60 * 60 * 1000
const FIVE_MINUTES_MS = 5 * 60 * 1000

export function useRestrictions({ enabled }: { enabled: boolean }) {
  return useQuery({
    queryKey: restrictionKeys.region(activeRegion.id),
    queryFn: ({ signal }) => getRestrictions(activeRegion.id, signal),
    staleTime: HOUR_MS,
    enabled,
  })
}

export function useTfrs({ enabled }: { enabled: boolean }) {
  return useQuery({
    queryKey: tfrKeys.region(activeRegion.id),
    queryFn: ({ signal }) => getTfrs(activeRegion.id, signal),
    staleTime: FIVE_MINUTES_MS,
    refetchInterval: FIVE_MINUTES_MS,
    enabled,
  })
}
