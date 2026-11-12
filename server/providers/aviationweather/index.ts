import type { Bounds } from '@common/geo.ts'
import { WeatherSnapshot } from '@common/weather.ts'
import { UpstreamError } from '../errors.ts'
import { fetchJson } from '../fetchJson.ts'
import { createPromiseCache } from '../promiseCache.ts'
import type { WeatherProvider } from '../WeatherProvider.ts'
import { toMetarList } from './normalise.ts'

const METAR_URL = 'https://aviationweather.gov/api/data/metar'
const MAX_RESPONSE_BYTES = 1_000_000
const MAX_METARS = 500
// METARs update about once an hour, and the API allows 100 requests a minute.
// One fetch per region per five minutes stays far under that cap.
const CACHE_MS = 5 * 60 * 1000

type AviationWeatherOptions = {
  fetch?: typeof fetch
  timeoutMs?: number
  cacheMs?: number
  now?: () => number
}

export function metarQueryUrl([[west, south], [east, north]]: Bounds): string {
  const params = new URLSearchParams({
    bbox: `${south},${west},${north},${east}`,
    format: 'json',
  })
  return `${METAR_URL}?${params}`
}

export function createAviationWeatherProvider({
  fetch = globalThis.fetch,
  timeoutMs = 8_000,
  cacheMs = CACHE_MS,
  now = Date.now,
}: AviationWeatherOptions = {}): WeatherProvider {
  const cached = createPromiseCache<WeatherSnapshot>({ ttlMs: cacheMs, now })

  async function fetchWeather(bounds: Bounds): Promise<WeatherSnapshot> {
    const json = await fetchJson(metarQueryUrl(bounds), {
      fetch,
      timeoutMs,
      maxBytes: MAX_RESPONSE_BYTES,
      source: 'Aviation Weather',
    })
    if (!Array.isArray(json)) throw new UpstreamError('Aviation Weather sent an unexpected METAR payload')
    const metars = toMetarList(json)
    if (metars.length === 0) throw new UpstreamError('Aviation Weather had no usable METARs')

    return WeatherSnapshot.parse({
      metars: metars.slice(0, MAX_METARS),
      fetchedAt: new Date(now()).toISOString(),
    })
  }

  return {
    getWeather: (bounds) => cached(JSON.stringify(bounds), () => fetchWeather(bounds)),
  }
}
