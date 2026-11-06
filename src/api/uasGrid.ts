import type { RegionId } from '@common/regions.ts'
import { UasGrid } from '@common/uas.ts'
import { apiFetch } from './client.ts'

export const uasGridKeys = {
  all: ['uas-grid'] as const,
  region: (region: RegionId) => [...uasGridKeys.all, region] as const,
}

export function getUasGrid(region: RegionId, signal: AbortSignal): Promise<UasGrid> {
  const query = new URLSearchParams({ region })
  return apiFetch(`/api/uas-grid?${query}`, UasGrid, { signal })
}
