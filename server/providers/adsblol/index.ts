import type { Aircraft, TrafficSnapshot } from '@common/aircraft.ts'
import type { Bounds } from '@common/geo.ts'
import { UpstreamError } from '../errors.ts'
import { fetchJson } from '../fetchJson.ts'
import { createPromiseCache } from '../promiseCache.ts'
import type { TrafficProvider } from '../TrafficProvider.ts'
import { circleCovering } from './circle.ts'
import { isRawLowTraffic, RawResponse, toAircraftList } from './normalise.ts'

export { circleCovering }

const BASE_URL = 'https://api.adsb.lol'
const MAX_RESPONSE_BYTES = 5_000_000
const MAX_AIRCRAFT = 5000

type AdsbLolOptions = {
  fetch?: typeof fetch
  timeoutMs?: number
  cacheMs?: number
  now?: () => number
}

function toTrafficSnapshot(timeMs: number, aircraft: readonly Aircraft[]): TrafficSnapshot {
  return {
    time: new Date(timeMs).toISOString(),
    source: 'adsblol',
    aircraft: aircraft.slice(0, MAX_AIRCRAFT),
  }
}

export function createAdsbLolProvider({
  fetch = globalThis.fetch,
  timeoutMs = 8000,
  cacheMs = 5000,
  now = Date.now,
}: AdsbLolOptions = {}): TrafficProvider {
  const cached = createPromiseCache<TrafficSnapshot>({ ttlMs: cacheMs, now })

  async function fetchRaw(bounds: Bounds): Promise<{ now: number; ac: unknown[] }> {
    const { centre, radiusNm } = circleCovering(bounds)
    const [lng, lat] = centre
    const url = `${BASE_URL}/v2/point/${lat.toFixed(4)}/${lng.toFixed(4)}/${radiusNm}`

    const json = await fetchJson(url, { fetch, timeoutMs, maxBytes: MAX_RESPONSE_BYTES, source: 'adsb.lol' })
    const body = RawResponse.safeParse(json)
    if (!body.success) throw new UpstreamError('adsb.lol response has an unexpected shape')
    return body.data
  }

  return {
    getSnapshot: (bounds) =>
      cached(`all:${JSON.stringify(bounds)}`, async () => {
        const data = await fetchRaw(bounds)
        return toTrafficSnapshot(data.now, toAircraftList(data.ac, bounds))
      }),
    getLowTraffic: (bounds, maxAltitudeM) =>
      cached(`low:${maxAltitudeM}:${JSON.stringify(bounds)}`, async () => {
        const data = await fetchRaw(bounds)
        const low: unknown[] = []
        for (const item of data.ac) {
          if (isRawLowTraffic(item, bounds, maxAltitudeM)) low.push(item)
        }
        return toTrafficSnapshot(data.now, toAircraftList(low, bounds))
      }),
  }
}
