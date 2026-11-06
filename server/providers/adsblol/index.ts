import { TrafficSnapshot } from '@common/aircraft.ts'
import type { Bounds, LngLat } from '@common/geo.ts'
import { metresToNauticalMiles } from '@common/units.ts'
import { UpstreamError } from '../errors.ts'
import { fetchJson } from '../fetchJson.ts'
import { createPromiseCache } from '../promiseCache.ts'
import type { TrafficProvider } from '../TrafficProvider.ts'
import { RawResponse, toAircraftList } from './normalise.ts'

const BASE_URL = 'https://api.adsb.lol'
const MAX_RADIUS_NM = 250
const MAX_RESPONSE_BYTES = 5_000_000
const MAX_AIRCRAFT = 5000
const EARTH_RADIUS_M = 6_371_000

type AdsbLolOptions = {
  fetch?: typeof fetch
  timeoutMs?: number
  cacheMs?: number
  now?: () => number
}

function distanceMetres([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a))
}

// adsb.lol only supports circle queries, so we ask for the circle that covers the box.
export function circleCovering([[west, south], [east, north]]: Bounds): { centre: LngLat; radiusNm: number } {
  const centre: LngLat = [(west + east) / 2, (south + north) / 2]
  const radiusNm = Math.ceil(metresToNauticalMiles(distanceMetres(centre, [east, north])))
  return { centre, radiusNm: Math.min(radiusNm, MAX_RADIUS_NM) }
}

export function createAdsbLolProvider({
  fetch = globalThis.fetch,
  timeoutMs = 8000,
  cacheMs = 5000,
  now = Date.now,
}: AdsbLolOptions = {}): TrafficProvider {
  const cached = createPromiseCache<TrafficSnapshot>({ ttlMs: cacheMs, now })

  async function fetchSnapshot(bounds: Bounds): Promise<TrafficSnapshot> {
    const { centre, radiusNm } = circleCovering(bounds)
    const [lng, lat] = centre
    const url = `${BASE_URL}/v2/point/${lat.toFixed(4)}/${lng.toFixed(4)}/${radiusNm}`

    const json = await fetchJson(url, { fetch, timeoutMs, maxBytes: MAX_RESPONSE_BYTES, source: 'adsb.lol' })
    const body = RawResponse.safeParse(json)
    if (!body.success) throw new UpstreamError('adsb.lol response has an unexpected shape')

    return TrafficSnapshot.parse({
      time: new Date(body.data.now).toISOString(),
      source: 'adsblol',
      aircraft: toAircraftList(body.data.ac, bounds).slice(0, MAX_AIRCRAFT),
    })
  }

  return {
    getSnapshot: (bounds) => cached(JSON.stringify(bounds), () => fetchSnapshot(bounds)),
  }
}
