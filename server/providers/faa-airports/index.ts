import { AirportSnapshot } from '@common/airports.ts'
import type { Bounds } from '@common/geo.ts'
import type { AirportProvider } from '../AirportProvider.ts'
import { FAA_ARCGIS_SERVICES, fetchGeoJsonFeatures } from '../arcgis.ts'
import { UpstreamError } from '../errors.ts'
import { createPromiseCache } from '../promiseCache.ts'
import { toAirportList } from './normalise.ts'

const QUERY_URL = `${FAA_ARCGIS_SERVICES}/US_Airport/FeatureServer/0/query`
const OUT_FIELDS = ['IDENT', 'ICAO_ID', 'NAME', 'TYPE_CODE', 'PRIVATEUSE', 'OPERSTATUS', 'MIL_CODE', 'ELEVATION', 'SERVCITY']
const MAX_RESPONSE_BYTES = 1_000_000
const MAX_AIRPORTS = 1000
const DAY_MS = 24 * 60 * 60 * 1000

type FaaOptions = {
  fetch?: typeof fetch
  timeoutMs?: number
  cacheMs?: number
  now?: () => number
}

export function airportsQueryUrl([[west, south], [east, north]]: Bounds): string {
  const params = new URLSearchParams({
    geometry: `${west},${south},${east},${north}`,
    geometryType: 'esriGeometryEnvelope',
    inSR: '4326',
    outSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    outFields: OUT_FIELDS.join(','),
    f: 'geojson',
  })
  return `${QUERY_URL}?${params}`
}

export function createFaaAirportProvider({
  fetch = globalThis.fetch,
  timeoutMs = 15_000,
  cacheMs = DAY_MS,
  now = Date.now,
}: FaaOptions = {}): AirportProvider {
  const cached = createPromiseCache<AirportSnapshot>({ ttlMs: cacheMs, now })

  async function fetchAirports(bounds: Bounds): Promise<AirportSnapshot> {
    const features = await fetchGeoJsonFeatures(airportsQueryUrl(bounds), {
      fetch,
      timeoutMs,
      maxBytes: MAX_RESPONSE_BYTES,
      source: 'FAA airports',
    })
    const airports = toAirportList(features)
    if (features.length > 0 && airports.length === 0) throw new UpstreamError('FAA airports had no usable features')
    return AirportSnapshot.parse({
      airports: airports.slice(0, MAX_AIRPORTS),
      fetchedAt: new Date(now()).toISOString(),
    })
  }

  return {
    getAirports: (bounds) => cached(JSON.stringify(bounds), () => fetchAirports(bounds)),
  }
}
