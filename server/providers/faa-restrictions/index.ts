import type { Bounds } from '@common/geo.ts'
import { RestrictionSnapshot } from '@common/restrictions.ts'
import { FAA_ARCGIS_SERVICES, fetchGeoJsonFeatures } from '../arcgis.ts'
import { createPromiseCache } from '../promiseCache.ts'
import type { RestrictionProvider } from '../RestrictionProvider.ts'
import {
  RawSecurityArea,
  RawSpecialUseAirspace,
  RawStadium,
  toRestrictionList,
  toSecurityArea,
  toSpecialUseAirspace,
  toStadium,
} from './normalise.ts'

const LAYERS = {
  stadiums: { service: 'Stadiums', fields: ['GLOBAL_ID', 'NAME', 'STATUS_CODE'] },
  security: {
    service: 'Part_Time_National_Security_UAS_Flight_Restrictions',
    fields: ['FAA_ID', 'Facility', 'Floor', 'Ceiling'],
  },
  sua: {
    service: 'Special_Use_Airspace',
    fields: [
      'GLOBAL_ID',
      'NAME',
      'TYPE_CODE',
      'UPPER_DESC',
      'UPPER_VAL',
      'UPPER_UOM',
      'UPPER_CODE',
      'LOWER_VAL',
      'LOWER_UOM',
      'LOWER_CODE',
      'TIMESOFUSE',
    ],
  },
} as const

export type RestrictionLayer = keyof typeof LAYERS

// The same simplification as Class B/C/D: about 30 m. All three Bay Area layers together are about 14 KB.
const SIMPLIFY_DEGREES = 0.0003
const MAX_RESPONSE_BYTES = 2_000_000
const MAX_RESTRICTIONS = 500
const DAY_MS = 24 * 60 * 60 * 1000

type FaaRestrictionOptions = {
  fetch?: typeof fetch
  timeoutMs?: number
  cacheMs?: number
  now?: () => number
}

export function restrictionQueryUrl(layer: RestrictionLayer, [[west, south], [east, north]]: Bounds): string {
  const { service, fields } = LAYERS[layer]
  const params = new URLSearchParams({
    where: '1=1',
    geometry: `${west},${south},${east},${north}`,
    geometryType: 'esriGeometryEnvelope',
    inSR: '4326',
    outSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    outFields: fields.join(','),
    maxAllowableOffset: String(SIMPLIFY_DEGREES),
    geometryPrecision: '5',
    f: 'geojson',
  })
  return `${FAA_ARCGIS_SERVICES}/${service}/FeatureServer/0/query?${params}`
}

// These layers follow the FAA's chart cycles, so a day-long cache costs nothing in freshness. TFRs change by
// the minute and come from another source, so they are not here.
export function createFaaRestrictionProvider({
  fetch = globalThis.fetch,
  timeoutMs = 15_000,
  cacheMs = DAY_MS,
  now = Date.now,
}: FaaRestrictionOptions = {}): RestrictionProvider {
  const cached = createPromiseCache<RestrictionSnapshot>({ ttlMs: cacheMs, now })

  function features(layer: RestrictionLayer, bounds: Bounds): Promise<unknown[]> {
    return fetchGeoJsonFeatures(restrictionQueryUrl(layer, bounds), {
      fetch,
      timeoutMs,
      maxBytes: MAX_RESPONSE_BYTES,
      source: `FAA ${LAYERS[layer].service}`,
    })
  }

  // All three or nothing: a missing layer would look like "no restrictions of that kind here".
  async function fetchSnapshot(bounds: Bounds): Promise<RestrictionSnapshot> {
    const [stadiums, security, sua] = await Promise.all([
      features('stadiums', bounds),
      features('security', bounds),
      features('sua', bounds),
    ])
    const restrictions = [
      ...toRestrictionList(stadiums, RawStadium, toStadium),
      ...toRestrictionList(security, RawSecurityArea, toSecurityArea),
      ...toRestrictionList(sua, RawSpecialUseAirspace, toSpecialUseAirspace),
    ]
    return RestrictionSnapshot.parse({ source: 'faa', restrictions: restrictions.slice(0, MAX_RESTRICTIONS) })
  }

  return {
    getRestrictions: (bounds) => cached(JSON.stringify(bounds), () => fetchSnapshot(bounds)),
  }
}
