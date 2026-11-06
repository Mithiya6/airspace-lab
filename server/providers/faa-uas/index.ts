import type { Bounds } from '@common/geo.ts'
import { UasGrid } from '@common/uas.ts'
import { UpstreamError } from '../errors.ts'
import { fetchJson } from '../fetchJson.ts'
import { createPromiseCache } from '../promiseCache.ts'
import type { UasGridProvider } from '../UasGridProvider.ts'
import { effectiveDate, RawPage, toCellList } from './normalise.ts'

const QUERY_URL =
  'https://services6.arcgis.com/ssFJjBXIUyZDrSYZ/arcgis/rest/services/FAA_UAS_FacilityMap_Data/FeatureServer/0/query'
// The layer's own limit per request. The Bay Area has about 3,300 cells, so it takes two pages.
const PAGE_SIZE = 2000
// A region needing more than this is not one we asked for; stop rather than hammer the FAA.
const MAX_PAGES = 10
const MAX_RESPONSE_BYTES = 5_000_000
const DAY_MS = 24 * 60 * 60 * 1000

type FaaUasOptions = {
  fetch?: typeof fetch
  timeoutMs?: number
  cacheMs?: number
  now?: () => number
}

// Attributes only: every cell is the same square, so its centre is enough and the shape is not fetched.
// Ordered by OBJECTID so pages never overlap or skip.
export function uasGridQueryUrl([[west, south], [east, north]]: Bounds, offset: number): string {
  const params = new URLSearchParams({
    where: '1=1',
    geometry: `${west},${south},${east},${north}`,
    geometryType: 'esriGeometryEnvelope',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    outFields: 'CEILING,UNIT,MAP_EFF,LATITUDE,LONGITUDE',
    returnGeometry: 'false',
    orderByFields: 'OBJECTID',
    resultOffset: String(offset),
    resultRecordCount: String(PAGE_SIZE),
    f: 'json',
  })
  return `${QUERY_URL}?${params}`
}

// The FAA updates the grid in 56-day cycles, so a day-long cache costs nothing in freshness.
export function createFaaUasGridProvider({
  fetch = globalThis.fetch,
  timeoutMs = 15_000,
  cacheMs = DAY_MS,
  now = Date.now,
}: FaaUasOptions = {}): UasGridProvider {
  const cached = createPromiseCache<UasGrid>({ ttlMs: cacheMs, now })

  async function fetchGrid(bounds: Bounds): Promise<UasGrid> {
    const items: unknown[] = []
    for (let page = 0; ; page++) {
      if (page === MAX_PAGES) throw new UpstreamError('FAA UAS grid has more pages than expected')
      const json = await fetchJson(uasGridQueryUrl(bounds, page * PAGE_SIZE), {
        fetch,
        timeoutMs,
        maxBytes: MAX_RESPONSE_BYTES,
        source: 'FAA UAS grid',
      })
      const body = RawPage.safeParse(json)
      if (!body.success) throw new UpstreamError('FAA UAS grid response has an unexpected shape')
      items.push(...body.data.features)
      if (!body.data.exceededTransferLimit) break
    }

    return UasGrid.parse({ source: 'faa', effective: effectiveDate(items), cells: toCellList(items) })
  }

  return {
    getGrid: (bounds) => cached(JSON.stringify(bounds), () => fetchGrid(bounds)),
  }
}
