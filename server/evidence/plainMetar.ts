import type { AltimeterSample } from '@common/altitude.ts'
import type { Bounds, LngLat } from '@common/geoMath.ts'
import { hectopascalsToPa } from '@common/units.ts'
import { UpstreamError } from '../providers/errors.ts'
import { fetchJson } from '../providers/fetchJson.ts'
import { metarQueryUrl } from '../providers/aviationweather/query.ts'

const TIMEOUT_MS = 8000
const MAX_RESPONSE_BYTES = 1_000_000
const ICAO = /^[A-Z0-9]{4}$/

export function plainSamples(body: unknown): AltimeterSample[] {
  if (!Array.isArray(body)) throw new UpstreamError('Aviation Weather sent an unexpected METAR payload')
  const samples: AltimeterSample[] = []
  for (const item of body) {
    const sample = sampleFrom(item)
    if (sample) samples.push(sample)
  }
  return samples
}

export async function readPlainMetarSamples(
  bounds: Bounds,
  fetchImpl: typeof fetch = globalThis.fetch,
): Promise<readonly AltimeterSample[]> {
  const json = await fetchJson(metarQueryUrl(bounds), {
    fetch: fetchImpl,
    timeoutMs: TIMEOUT_MS,
    maxBytes: MAX_RESPONSE_BYTES,
    source: 'Aviation Weather',
  })
  return plainSamples(json)
}

function sampleFrom(item: unknown): AltimeterSample | null {
  if (!isRecord(item)) return null
  const { icaoId, lat, lon, altim, obsTime } = item
  if (typeof icaoId !== 'string' || !ICAO.test(icaoId)) return null
  if (!isFiniteIn(lat, -90, 90) || !isFiniteIn(lon, -180, 180)) return null
  if (typeof altim !== 'number' || !Number.isFinite(altim)) return null
  if (typeof obsTime !== 'number' || !Number.isFinite(obsTime)) return null
  const observedAtMs = obsTime * 1000
  if (!Number.isFinite(observedAtMs)) return null
  const observed = new Date(observedAtMs)
  if (Number.isNaN(observed.getTime())) return null
  const position: LngLat = [lon, lat]
  return {
    icao: icaoId,
    position,
    altimeterPa: hectopascalsToPa(altim),
    observedAt: observed.toISOString(),
  }
}

function isFiniteIn(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
