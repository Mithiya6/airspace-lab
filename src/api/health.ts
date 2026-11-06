import { HealthResponse } from '@common/health.ts'
import { apiFetch } from './client.ts'

export const healthKeys = {
  all: ['health'] as const,
}

export function getHealth(signal: AbortSignal): Promise<HealthResponse> {
  return apiFetch('/api/health', HealthResponse, { signal })
}
