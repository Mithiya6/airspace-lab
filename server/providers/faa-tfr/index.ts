import type { Bounds } from '@common/geo.ts'
import { RestrictionSnapshot } from '@common/restrictions.ts'
import { UpstreamError } from '../errors.ts'
import { fetchJson, fetchText } from '../fetchJson.ts'
import { createPromiseCache } from '../promiseCache.ts'
import type { RestrictionProvider } from '../RestrictionProvider.ts'
import { tfrIdsIn, toTfrRestrictions } from './normalise.ts'

// tfr.faa.gov is public but undocumented: the list of active TFR outlines (no limits or times in it), then
// one XML file per NOTAM with the details. Its `bbox` parameter is ignored, so the whole list (~60 KB) is
// fetched and filtered here.
export const TFR_LIST_URL =
  'https://tfr.faa.gov/geoserver/TFR/ows?service=WFS&version=1.1.0&request=GetFeature&typeName=TFR:V_TFR_LOC&outputFormat=application/json'

export function tfrDetailUrl(notamId: string): string {
  return `https://tfr.faa.gov/download/detail_${notamId.replace('/', '_')}.xml`
}

const MAX_LIST_BYTES = 2_000_000
// The largest seen is about 200 KB (6/2481, five areas in Alaska).
const MAX_DETAIL_BYTES = 1_000_000
// The Bay Area usually has none to a few; far more means the filter or the feed is wrong.
const MAX_TFRS = 25
const FIFTEEN_MINUTES_MS = 15 * 60 * 1000

type FaaTfrOptions = {
  fetch?: typeof fetch
  timeoutMs?: number
  cacheMs?: number
  now?: () => number
}

// TFRs are issued at short notice, so the cache is short too.
export function createFaaTfrProvider({
  fetch = globalThis.fetch,
  timeoutMs = 10_000,
  cacheMs = FIFTEEN_MINUTES_MS,
  now = Date.now,
}: FaaTfrOptions = {}): RestrictionProvider {
  const cached = createPromiseCache<RestrictionSnapshot>({ ttlMs: cacheMs, now })

  // Every detail or nothing: one missing file would hide a TFR that is in the list.
  async function fetchSnapshot(bounds: Bounds): Promise<RestrictionSnapshot> {
    const list = await fetchJson(TFR_LIST_URL, { fetch, timeoutMs, maxBytes: MAX_LIST_BYTES, source: 'FAA TFR list' })
    const ids = tfrIdsIn(list, bounds)
    if (ids.length > MAX_TFRS) throw new UpstreamError(`FAA TFR feed: ${ids.length} TFRs in the region`)

    const details = await Promise.all(
      ids.map((id) =>
        fetchText(tfrDetailUrl(id), { fetch, timeoutMs, maxBytes: MAX_DETAIL_BYTES, source: `FAA TFR ${id}` }, 'application/xml'),
      ),
    )
    const restrictions = ids.flatMap((id, i) => toTfrRestrictions(id, details[i] ?? ''))
    return RestrictionSnapshot.parse({ source: 'faa-tfr', restrictions })
  }

  return {
    getRestrictions: (bounds) => cached(JSON.stringify(bounds), () => fetchSnapshot(bounds)),
  }
}
