import { REGIONS } from '@common/regions.ts'
import { hectopascalsToPa } from '@common/units.ts'
import type { WeatherSnapshot } from '@common/weather.ts'
import { describe, expect, it, vi } from 'vitest'
import {
  ALTIMETER_KEY,
  ALTIMETER_MAX_AGE_MIN,
  ALTIMETER_REFRESH_MS,
  createAltimeterSource,
  type AltimeterCache,
} from './altimeter.ts'

const bounds = REGIONS.sfbay.dataBounds
const runAt = 1_762_531_200_000
const altimeterPa = hectopascalsToPa(1022)
const MINUTE = 60_000

function weatherAt(observedAt: number, pressurePa = altimeterPa): WeatherSnapshot {
  return {
    fetchedAt: new Date(observedAt).toISOString(),
    metars: [
      {
        icao: 'KSFO',
        observedAt: new Date(observedAt).toISOString(),
        position: [-122.3656, 37.6196],
        windDirDeg: null,
        windSpeedMs: null,
        windGustMs: null,
        visibilityM: null,
        visibilityAtLeast: false,
        altimeterPa: pressurePa,
        temperatureC: null,
        dewpointC: null,
        clouds: [],
        verticalVisibilityM: null,
        weather: null,
        flightCategory: 'VFR',
        raw: 'METAR KSFO',
      },
    ],
  }
}

function memoryCache(initial?: string): AltimeterCache & { values: Map<string, string>; put: ReturnType<typeof vi.fn> } {
  const values = new Map<string, string>()
  if (initial !== undefined) values.set(ALTIMETER_KEY, initial)
  return {
    values,
    get: (key) => Promise.resolve(values.get(key) ?? null),
    put: vi.fn((key: string, value: string) => {
      values.set(key, value)
      return Promise.resolve()
    }),
  }
}

describe('createAltimeterSource', () => {
  it('fetches weather on a miss, returns the nearest reading and stores it', async () => {
    const cache = memoryCache()
    const getWeather = vi.fn(() => Promise.resolve(weatherAt(runAt - 20 * MINUTE)))
    const getAltimeter = createAltimeterSource({ bounds, getWeather, cache })

    expect(await getAltimeter(runAt)).toEqual({ altimeterPa, icao: 'KSFO' })
    expect(getWeather).toHaveBeenCalledTimes(1)
    expect(cache.put).toHaveBeenCalledTimes(1)
  })

  it('does not fetch weather again while the stored reading is fresh', async () => {
    const cache = memoryCache()
    const getWeather = vi.fn(() => Promise.resolve(weatherAt(runAt - 20 * MINUTE)))
    const getAltimeter = createAltimeterSource({ bounds, getWeather, cache })

    await getAltimeter(runAt)
    expect(await getAltimeter(runAt + ALTIMETER_REFRESH_MS - MINUTE)).toEqual({ altimeterPa, icao: 'KSFO' })
    expect(getWeather).toHaveBeenCalledTimes(1)
  })

  it('shares the reading with a new instance through the cache', async () => {
    const cache = memoryCache()
    const first = createAltimeterSource({ bounds, getWeather: () => Promise.resolve(weatherAt(runAt)), cache })
    await first(runAt)

    const getWeather = vi.fn(() => Promise.resolve(weatherAt(runAt)))
    const second = createAltimeterSource({ bounds, getWeather, cache })
    expect(await second(runAt + MINUTE)).toEqual({ altimeterPa, icao: 'KSFO' })
    expect(getWeather).not.toHaveBeenCalled()
  })

  it('refreshes once the stored reading is 10 minutes old', async () => {
    const cache = memoryCache()
    const newer = hectopascalsToPa(1019)
    const getWeather = vi
      .fn<() => Promise<WeatherSnapshot>>()
      .mockResolvedValueOnce(weatherAt(runAt))
      .mockResolvedValueOnce(weatherAt(runAt + 5 * MINUTE, newer))
    const getAltimeter = createAltimeterSource({ bounds, getWeather, cache })

    await getAltimeter(runAt)
    expect(await getAltimeter(runAt + ALTIMETER_REFRESH_MS)).toEqual({ altimeterPa: newer, icao: 'KSFO' })
    expect(getWeather).toHaveBeenCalledTimes(2)
  })

  it('returns null and remembers the outage, so weather is not refetched every minute', async () => {
    const cache = memoryCache()
    const getWeather = vi.fn(() => Promise.reject(new Error('Aviation Weather responded 502')))
    const getAltimeter = createAltimeterSource({ bounds, getWeather, cache })

    expect(await getAltimeter(runAt)).toBeNull()
    expect(await getAltimeter(runAt + MINUTE)).toBeNull()
    expect(getWeather).toHaveBeenCalledTimes(1)
  })

  it('drops a stored reading whose METAR is older than 90 minutes', async () => {
    const cache = memoryCache()
    const observedAt = runAt - (ALTIMETER_MAX_AGE_MIN - 5) * MINUTE
    const getAltimeter = createAltimeterSource({
      bounds,
      getWeather: () => Promise.resolve(weatherAt(observedAt)),
      cache,
    })

    expect(await getAltimeter(runAt)).toEqual({ altimeterPa, icao: 'KSFO' })
    expect(await getAltimeter(runAt + 6 * MINUTE)).toBeNull()
  })

  it('treats an unreadable stored value as a miss', async () => {
    for (const stored of ['not json', '{"fetchedAt":"now"}', `{"fetchedAt":${runAt},"reading":{"icao":"KSFO"}}`]) {
      const cache = memoryCache(stored)
      const getWeather = vi.fn(() => Promise.resolve(weatherAt(runAt)))
      const getAltimeter = createAltimeterSource({ bounds, getWeather, cache })

      expect(await getAltimeter(runAt)).toEqual({ altimeterPa, icao: 'KSFO' })
      expect(getWeather).toHaveBeenCalledTimes(1)
    }
  })

  it('still returns a reading when the cache read and write both fail', async () => {
    const cache: AltimeterCache = {
      get: () => Promise.reject(new Error('KV unavailable')),
      put: () => Promise.reject(new Error('KV unavailable')),
    }
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const getAltimeter = createAltimeterSource({
      bounds,
      getWeather: () => Promise.resolve(weatherAt(runAt)),
      cache,
    })

    expect(await getAltimeter(runAt)).toEqual({ altimeterPa, icao: 'KSFO' })
    expect(logged).toHaveBeenCalledTimes(1)
    logged.mockRestore()
  })
})
