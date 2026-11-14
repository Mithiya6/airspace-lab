import { COLLECT_MAX_MSL_M, type Sighting } from '@common/ceilingMath.ts'
import type { Bounds } from '@common/geoMath.ts'
import { feetToMetres } from '@common/units.ts'
import { circleCovering } from '../providers/adsblol/circle.ts'
import { isRawLowTraffic } from '../providers/adsblol/rawLow.ts'
import { UpstreamError } from '../providers/errors.ts'
import { fetchJson } from '../providers/fetchJson.ts'

const BASE_URL = 'https://api.adsb.lol'
const ATTEMPT1_TIMEOUT_MS = 5000
const ATTEMPT2_TIMEOUT_MS = 8000
const DEFAULT_RETRY_WAIT_MS = 3000
const MAX_JITTER_MS = 500
const MAX_RETRY_AFTER_SEC = 10
const MAX_RESPONSE_BYTES = 5_000_000
const MAX_SIGHTINGS = 5000
const MAX_POSITION_AGE_S = 60
const HEX = /^~?[0-9a-f]{6}$/

export type FetchPlainLowOptions = {
  fetch?: typeof fetch
  sleep?: (ms: number) => Promise<void>
  jitterMs?: () => number
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function defaultJitterMs(): number {
  return Math.floor(Math.random() * (MAX_JITTER_MS + 1))
}

function isRetriable(err: UpstreamError): boolean {
  const { status } = err
  return status === 0 || status === 429 || (status !== undefined && status >= 500)
}

/** Milliseconds to wait before retry, or null when the error must not be retried. */
function retryWaitMs(err: UpstreamError, jitterMs: () => number): number | null {
  if (!isRetriable(err)) return null
  if (err.status === 429 && typeof err.retryAfterSec === 'number' && Number.isFinite(err.retryAfterSec)) {
    if (err.retryAfterSec > MAX_RETRY_AFTER_SEC) return null
    return err.retryAfterSec * 1000
  }
  return DEFAULT_RETRY_WAIT_MS + jitterMs()
}

export function plainLowSightings(recorded: readonly unknown[], bounds: Bounds, observedAt: number): Sighting[] {
  const sightings: Sighting[] = []
  for (const item of recorded) {
    if (sightings.length >= MAX_SIGHTINGS) break
    const sighting = sightingFrom(item, bounds, observedAt)
    if (sighting) sightings.push(sighting)
  }
  return sightings
}

export async function fetchPlainLowSightings(
  bounds: Bounds,
  observedAt: number,
  { fetch: fetchImpl = globalThis.fetch, sleep = defaultSleep, jitterMs = defaultJitterMs }: FetchPlainLowOptions = {},
): Promise<{ aircraft: number; sightings: Sighting[] }> {
  const { centre, radiusNm } = circleCovering(bounds)
  const [lng, lat] = centre
  const url = `${BASE_URL}/v2/point/${lat.toFixed(4)}/${lng.toFixed(4)}/${radiusNm}`

  let lastError: unknown
  for (let attempt = 0; attempt < 2; attempt++) {
    const timeoutMs = attempt === 0 ? ATTEMPT1_TIMEOUT_MS : ATTEMPT2_TIMEOUT_MS
    try {
      const json = await fetchJson(url, {
        fetch: fetchImpl,
        timeoutMs,
        maxBytes: MAX_RESPONSE_BYTES,
        source: 'adsb.lol',
      })
      if (!isTrafficBody(json)) throw new UpstreamError('adsb.lol response has an unexpected shape')
      const sightings = plainLowSightings(json.ac, bounds, observedAt)
      return { aircraft: sightings.length, sightings }
    } catch (err) {
      lastError = err
      if (attempt === 0 && err instanceof UpstreamError) {
        const waitMs = retryWaitMs(err, jitterMs)
        if (waitMs !== null) {
          await sleep(waitMs)
          continue
        }
      }
      throw err
    }
  }
  throw lastError
}

function sightingFrom(item: unknown, bounds: Bounds, observedAt: number): Sighting | null {
  if (!isRawLowTraffic(item, bounds, COLLECT_MAX_MSL_M) || !isRecord(item)) return null
  if (!positionIsFresh(item.seen_pos)) return null
  const icao24 = icao24Of(item.hex)
  if (icao24 === null) return null
  const altitudeFt = item.alt_baro
  const lat = item.lat
  const lon = item.lon
  if (typeof altitudeFt !== 'number' || typeof lat !== 'number' || typeof lon !== 'number') return null
  return {
    observedAt,
    icao24,
    position: [lon, lat],
    altitudeM: feetToMetres(altitudeFt),
    altitudeQnhM: null,
  }
}

function icao24Of(hex: unknown): string | null {
  if (typeof hex !== 'string') return null
  const icao24 = hex.toLowerCase()
  return HEX.test(icao24) ? icao24 : null
}

function positionIsFresh(seenPos: unknown): boolean {
  if (seenPos == null) return true
  return typeof seenPos === 'number' && Number.isFinite(seenPos) && seenPos <= MAX_POSITION_AGE_S
}

function isTrafficBody(value: unknown): value is { now: number; ac: unknown[] } {
  return isRecord(value) && typeof value.now === 'number' && Number.isFinite(value.now) && Array.isArray(value.ac)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
