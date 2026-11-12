import { CeilingEvidence } from '@common/ceilingEvidence.ts'
import type { RegionId } from '@common/regions.ts'
import { apiFetch } from './client.ts'

export const ceilingEvidenceKeys = {
  all: ['ceiling-evidence'] as const,
  region: (region: RegionId) => [...ceilingEvidenceKeys.all, region] as const,
}

export function getCeilingEvidence(region: RegionId, signal: AbortSignal): Promise<CeilingEvidence> {
  const query = new URLSearchParams({ region })
  return apiFetch(`/api/ceiling-evidence?${query}`, CeilingEvidence, { signal })
}
