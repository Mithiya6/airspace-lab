import { HealthResponse } from '@contracts/health.ts'
import { apiFetch } from '../client.ts'

/** TanStack Query keys for health, so every caller shares the same cache entry. */
export const healthKeys = {
  all: ['health'] as const,
}

/** GET /api/health — is the BFF reachable? */
export function getHealth(signal: AbortSignal): Promise<HealthResponse> {
  return apiFetch('/api/health', HealthResponse, { signal })
}
