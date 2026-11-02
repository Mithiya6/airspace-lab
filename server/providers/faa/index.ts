import { AirspaceSnapshot } from '@common/airspace.ts'
import type { Bounds } from '@common/geo.ts'
import type { AirspaceProvider } from '../AirspaceProvider.ts'
import { UpstreamError } from '../errors.ts'
import { fetchJson } from '../fetchJson.ts'
import { createPromiseCache } from '../promiseCache.ts'
import { RawResponse, toZoneList } from './normalise.ts'

const QUERY_URL =
  'https://services6.arcgis.com/ssFJjBXIUyZDrSYZ/arcgis/rest/services/Class_Airspace/FeatureServer/0/query'
const OUT_FIELDS = [
  'GLOBAL_ID',
  'IDENT',
  'NAME',
  'CLASS',
  'UPPER_DESC',
  'UPPER_VAL',
  'UPPER_UOM',
  'UPPER_CODE',
  'LOWER_VAL',
  'LOWER_UOM',
  'LOWER_CODE',
  'WKHR_CODE',
]
// About 30 m: invisible at map scale, and it shrinks the Bay Area from 2.1 MB to about 31 KB.
const SIMPLIFY_DEGREES = 0.0003
const MAX_RESPONSE_BYTES = 5_000_000
const MAX_ZONES = 500
const DAY_MS = 24 * 60 * 60 * 1000

type FaaOptions = {
  fetch?: typeof fetch
  timeoutMs?: number
  cacheMs?: number
  now?: () => number
}

export function airspaceQueryUrl([[west, south], [east, north]]: Bounds): string {
  const params = new URLSearchParams({
    where: "CLASS IN ('B','C','D')",
    geometry: `${west},${south},${east},${north}`,
    geometryType: 'esriGeometryEnvelope',
    inSR: '4326',
    outSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    outFields: OUT_FIELDS.join(','),
    maxAllowableOffset: String(SIMPLIFY_DEGREES),
    geometryPrecision: '5',
    f: 'geojson',
  })
  return `${QUERY_URL}?${params}`
}

// The FAA publishes new airspace every eight weeks, so a day-long cache costs nothing in freshness.
export function createFaaAirspaceProvider({
  fetch = globalThis.fetch,
  timeoutMs = 15_000,
  cacheMs = DAY_MS,
  now = Date.now,
}: FaaOptions = {}): AirspaceProvider {
  const cached = createPromiseCache<AirspaceSnapshot>({ ttlMs: cacheMs, now })

  async function fetchSnapshot(bounds: Bounds): Promise<AirspaceSnapshot> {
    const json = await fetchJson(airspaceQueryUrl(bounds), {
      fetch,
      timeoutMs,
      maxBytes: MAX_RESPONSE_BYTES,
      source: 'FAA airspace',
    })
    const body = RawResponse.safeParse(json)
    if (!body.success) throw new UpstreamError('FAA airspace response has an unexpected shape')
    // A partial answer would silently drop zones, which is worse than no answer.
    if (body.data.exceededTransferLimit || body.data.properties?.exceededTransferLimit) {
      throw new UpstreamError('FAA airspace response was truncated')
    }

    return AirspaceSnapshot.parse({
      source: 'faa',
      effective: null,
      zones: toZoneList(body.data.features).slice(0, MAX_ZONES),
    })
  }

  return {
    getSnapshot: (bounds) => cached(JSON.stringify(bounds), () => fetchSnapshot(bounds)),
  }
}
