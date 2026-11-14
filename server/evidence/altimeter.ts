import { nearestAltimeter, type AltimeterReading } from '@common/altitude.ts'
import type { Bounds, LngLat } from '@common/geo.ts'
import type { WeatherSnapshot } from '@common/weather.ts'

export const ALTIMETER_KEY = 'evidence:altimeter:v1'
// METARs change about once an hour. One refresh per 10 minutes is ~144 KV writes a day (free plan: 1,000).
export const ALTIMETER_REFRESH_MS = 10 * 60 * 1000
export const ALTIMETER_MAX_AGE_MIN = 90

const KV_TTL_SECONDS = 60 * 60

export type AltimeterCache = {
  get: (key: string) => Promise<string | null>
  put: (key: string, value: string, ttlSeconds: number) => Promise<void>
}

export type AltimeterSourceInput = {
  bounds: Bounds
  getWeather: () => Promise<WeatherSnapshot>
  cache: AltimeterCache
}

type CachedAltimeter = {
  fetchedAt: number
  // null = weather was down or had no usable reading; cached too, so an outage is not refetched every minute.
  reading: (AltimeterReading & { observedAt: number }) | null
}

// The cron Worker often starts cold, so a memory cache misses and every run pays for the METAR fetch and
// parse. KV is shared by all instances: most runs read one small value and do no weather work at all.
export function createAltimeterSource({ bounds, getWeather, cache }: AltimeterSourceInput) {
  const centre = boundsCentre(bounds)

  async function refresh(runAt: number): Promise<CachedAltimeter> {
    let reading: CachedAltimeter['reading'] = null
    try {
      const weather = await getWeather()
      const nearest = nearestAltimeter(centre, weather.metars, runAt, { maxAgeMin: ALTIMETER_MAX_AGE_MIN })
      const metar = nearest && weather.metars.find((candidate) => candidate.icao === nearest.icao)
      if (nearest && metar) reading = { ...nearest, observedAt: Date.parse(metar.observedAt) }
    } catch {
      // Weather is optional for collection: keep pressure altitude and continue.
    }
    const entry: CachedAltimeter = { fetchedAt: runAt, reading }
    await cache.put(ALTIMETER_KEY, JSON.stringify(entry), KV_TTL_SECONDS).catch((error: unknown) => {
      console.error(error)
    })
    return entry
  }

  return async function getAltimeter(runAt: number): Promise<AltimeterReading | null> {
    const cached = parseCached(await cache.get(ALTIMETER_KEY).catch(() => null))
    const fresh = cached !== null && Math.abs(runAt - cached.fetchedAt) < ALTIMETER_REFRESH_MS
    const { reading } = fresh ? cached : await refresh(runAt)
    if (reading === null) return null
    if (runAt - reading.observedAt > ALTIMETER_MAX_AGE_MIN * 60_000) return null
    return { altimeterPa: reading.altimeterPa, icao: reading.icao }
  }
}

function boundsCentre([[west, south], [east, north]]: Bounds): LngLat {
  return [(west + east) / 2, (south + north) / 2]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// Plain checks, no zod: this runs every minute inside the cron's CPU budget.
function parseCached(text: string | null): CachedAltimeter | null {
  if (text === null) return null
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return null
  }
  if (!isRecord(value) || typeof value.fetchedAt !== 'number' || !Number.isFinite(value.fetchedAt)) return null
  const { fetchedAt, reading } = value
  if (reading === null) return { fetchedAt, reading: null }
  if (!isRecord(reading)) return null
  const { altimeterPa, icao, observedAt } = reading
  if (typeof altimeterPa !== 'number' || !Number.isFinite(altimeterPa)) return null
  if (typeof observedAt !== 'number' || !Number.isFinite(observedAt)) return null
  if (typeof icao !== 'string' || icao.length === 0) return null
  return { fetchedAt, reading: { altimeterPa, icao, observedAt } }
}
