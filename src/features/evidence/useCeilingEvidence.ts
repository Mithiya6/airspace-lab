import { useQuery } from '@tanstack/react-query'
import { ceilingEvidenceKeys, getCeilingEvidence } from '../../api/ceilingEvidence.ts'
import { activeRegion } from '../../shared/config/region.ts'
import { useEvidenceWindow } from './evidenceWindowStore.ts'

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000
const SIX_HOURS_MS = 6 * 60 * 60 * 1000

export function useCeilingEvidence({ enabled }: { enabled: boolean }) {
  const window = useEvidenceWindow((s) => s.window)
  const staleTime = window === '24h' ? FIFTEEN_MINUTES_MS : SIX_HOURS_MS

  return useQuery({
    queryKey: ceilingEvidenceKeys.region(activeRegion.id, window),
    queryFn: ({ signal }) => getCeilingEvidence(activeRegion.id, window, signal),
    staleTime,
    enabled,
  })
}
