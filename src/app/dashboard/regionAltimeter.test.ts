import { hectopascalsToPa } from '@common/units.ts'
import type { Metar } from '@common/weather.ts'
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useRegionAltimeter } from './regionAltimeter.ts'

const START = Date.parse('2026-11-13T08:00:00.000Z')
const MINUTE_MS = 60_000

function metar(observedAt: string): Metar {
  return {
    icao: 'KSFO',
    observedAt,
    position: [-122.3, 37.65],
    windDirDeg: 180,
    windSpeedMs: 3,
    windGustMs: null,
    visibilityM: 16093,
    visibilityAtLeast: true,
    altimeterPa: hectopascalsToPa(1021.8),
    temperatureC: 15,
    dewpointC: 10,
    clouds: [],
    verticalVisibilityM: null,
    weather: null,
    flightCategory: 'VFR',
    raw: 'METAR KSFO',
  }
}

describe('useRegionAltimeter', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(START)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('keeps a reading under 90 minutes, drops it after 91, and restores a newer one', () => {
    const { result, rerender } = renderHook(({ metars }: { metars: Metar[] }) => useRegionAltimeter(metars), {
      initialProps: { metars: [metar(new Date(START).toISOString())] },
    })

    expect(result.current).toEqual({ altimeterPa: hectopascalsToPa(1021.8), icao: 'KSFO' })

    act(() => {
      vi.advanceTimersByTime(91 * MINUTE_MS)
    })

    expect(result.current).toBeNull()

    rerender({ metars: [metar(new Date(START + 91 * MINUTE_MS).toISOString())] })

    expect(result.current).toEqual({ altimeterPa: hectopascalsToPa(1021.8), icao: 'KSFO' })
  })
})
