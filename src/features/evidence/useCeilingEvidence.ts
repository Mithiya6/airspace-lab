import { useQuery } from '@tanstack/react-query'
import { ceilingEvidenceKeys, getCeilingEvidence } from '../../api/ceilingEvidence.ts'
import { activeRegion } from '../../shared/config/region.ts'

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000

/** Last 24 h of low passes. Loaded only while the layer is on; fresh for 15 min, like the shared cache. */
export function useCeilingEvidence({ enabled }: { enabled: boolean }) {
  return useQuery({
    queryKey: ceilingEvidenceKeys.region(activeRegion.id),
    queryFn: ({ signal }) => getCeilingEvidence(activeRegion.id, signal),
    staleTime: FIFTEEN_MINUTES_MS,
    enabled,
  })
}
