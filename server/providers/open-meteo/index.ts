import { GroundElevation, roundToElevationGrid } from '@common/elevation.ts'
import type { LngLat } from '@common/geo.ts'
import { z } from 'zod'
import type { ElevationProvider } from '../ElevationProvider.ts'
import { UpstreamError } from '../errors.ts'
import { fetchJson } from '../fetchJson.ts'
import { createPromiseCache } from '../promiseCache.ts'

const QUERY_URL = 'https://api.open-meteo.com/v1/elevation'
const TIMEOUT_MS = 8000
const MAX_RESPONSE_BYTES = 10_000
const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const MAX_ENTRIES = 5000

const RawResponse = z.object({ elevation: z.array(z.number()).min(1) })

type OpenMeteoOptions = {
  fetch?: typeof fetch
  timeoutMs?: number
  now?: () => number
}

export function elevationQueryUrl([lng, lat]: LngLat): string {
  const params = new URLSearchParams({ latitude: lat.toFixed(3), longitude: lng.toFixed(3) })
  return `${QUERY_URL}?${params}`
}

export function createOpenMeteoElevationProvider({
  fetch = globalThis.fetch,
  timeoutMs = TIMEOUT_MS,
  now = Date.now,
}: OpenMeteoOptions = {}): ElevationProvider {
  const cached = createPromiseCache<GroundElevation>({ ttlMs: WEEK_MS, now, maxEntries: MAX_ENTRIES })

  async function fetchElevation(position: LngLat): Promise<GroundElevation> {
    const json = await fetchJson(elevationQueryUrl(position), { fetch, timeoutMs, maxBytes: MAX_RESPONSE_BYTES, source: 'Open-Meteo elevation' })
    const body = RawResponse.safeParse(json)
    const metres = body.success ? body.data.elevation[0] : undefined
    if (metres === undefined || !Number.isFinite(metres)) throw new UpstreamError('Open-Meteo elevation has no value for this point')

    return GroundElevation.parse({
      source: 'open-meteo',
      position,
      groundMslM: Math.max(0, metres),
    })
  }

  return {
    getElevation([lng, lat]) {
      const position: LngLat = [roundToElevationGrid(lng), roundToElevationGrid(lat)]
      return cached(position.join(','), () => fetchElevation(position))
    },
  }
}
