import type { RegionId } from '@common/regions.ts'
import { RestrictionSnapshot } from '@common/restrictions.ts'
import { apiFetch } from './client.ts'

export const restrictionKeys = {
  all: ['restrictions'] as const,
  region: (region: RegionId) => [...restrictionKeys.all, region] as const,
}

export const tfrKeys = {
  all: ['tfrs'] as const,
  region: (region: RegionId) => [...tfrKeys.all, region] as const,
}

export function getRestrictions(region: RegionId, signal: AbortSignal): Promise<RestrictionSnapshot> {
  const query = new URLSearchParams({ region })
  return apiFetch(`/api/restrictions?${query}`, RestrictionSnapshot, { signal })
}

/** TFRs. A failure here means "TFRs unavailable", never "no TFRs". */
export function getTfrs(region: RegionId, signal: AbortSignal): Promise<RestrictionSnapshot> {
  const query = new URLSearchParams({ region })
  return apiFetch(`/api/tfrs?${query}`, RestrictionSnapshot, { signal })
}
