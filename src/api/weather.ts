import type { RegionId } from '@common/regions.ts'
import { WeatherSnapshot } from '@common/weather.ts'
import { apiFetch } from './client.ts'

export const weatherKeys = {
  all: ['weather'] as const,
  region: (region: RegionId) => [...weatherKeys.all, region] as const,
}

export function getWeather(region: RegionId, signal: AbortSignal): Promise<WeatherSnapshot> {
  const query = new URLSearchParams({ region })
  return apiFetch(`/api/weather?${query}`, WeatherSnapshot, { signal })
}
