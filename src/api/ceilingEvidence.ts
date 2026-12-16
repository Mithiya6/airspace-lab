import { CeilingEvidence, type EvidenceWindow } from '@common/ceilingEvidence.ts'
import type { RegionId } from '@common/regions.ts'
import { apiFetch } from './client.ts'

export const ceilingEvidenceKeys = {
  all: ['ceiling-evidence'] as const,
  region: (region: RegionId, window: EvidenceWindow) =>
    [...ceilingEvidenceKeys.all, region, window] as const,
}

export function getCeilingEvidence(
  region: RegionId,
  window: EvidenceWindow,
  signal: AbortSignal,
): Promise<CeilingEvidence> {
  const query = new URLSearchParams({ region, window })
  return apiFetch(`/api/ceiling-evidence?${query}`, CeilingEvidence, { signal })
}
