import type { Metar } from '@common/weather.ts'
import { hectopascalsToPa, knotsToMps, statuteMilesToMetres } from '@common/units.ts'
import { describe, expect, it } from 'vitest'
import {
  formatAltimeter,
  formatFlightCategory,
  formatObservedAt,
  formatVisibility,
  formatWind,
  METAR_OLD_AFTER_MS,
} from './format.ts'

const base: Metar = {
  icao: 'KSFO',
  observedAt: '2026-11-12T06:56:00.000Z',
  position: [-122.3656, 37.6196],
  windDirDeg: 180,
  windSpeedMs: knotsToMps(3),
  windGustMs: null,
  visibilityM: statuteMilesToMetres(10),
  visibilityAtLeast: true,
  altimeterPa: hectopascalsToPa(1021.8),
  temperatureC: 15,
  dewpointC: 10,
  clouds: [],
  verticalVisibilityM: null,
  weather: null,
  flightCategory: 'VFR',
  raw: 'KSFO',
}

describe('METAR formatters', () => {
  it('formats calm, variable and directional wind', () => {
    expect(formatWind({ ...base, windDirDeg: 0, windSpeedMs: 0 })).toBe('Calm')
    expect(formatWind({ ...base, windDirDeg: 'variable', windSpeedMs: knotsToMps(3) })).toBe('Variable 3 kt')
    expect(formatWind({ ...base, windDirDeg: 0, windSpeedMs: knotsToMps(8) })).toBe('360° 8 kt')
    expect(formatWind({ ...base, windDirDeg: 10, windSpeedMs: knotsToMps(8) })).toBe('010° 8 kt')
    expect(formatWind({ ...base, windDirDeg: 170, windSpeedMs: knotsToMps(8) })).toBe('170° 8 kt')
    expect(formatWind({ ...base, windDirDeg: 180, windSpeedMs: knotsToMps(3) })).toBe('180° 3 kt')
  })

  it('formats 10+ statute miles and a measured visibility', () => {
    expect(formatVisibility({ ...base, visibilityAtLeast: true })).toBe('10+ SM')
    expect(formatVisibility({ ...base, visibilityM: statuteMilesToMetres(5), visibilityAtLeast: false })).toBe('5.0 SM')
  })

  it('formats altimeter in inches of mercury', () => {
    expect(formatAltimeter(base)).toBe('30.17 inHg')
  })

  it('keeps flight category as letters, including when missing', () => {
    expect(formatFlightCategory('IFR')).toBe('IFR')
    expect(formatFlightCategory(null)).toBe('Not reported')
  })

  it('marks observations older than 90 minutes', () => {
    const now = Date.parse('2026-11-12T08:30:00.000Z')
    expect(formatObservedAt(base, now).old).toBe(true)
    expect(formatObservedAt(base, Date.parse(base.observedAt) + METAR_OLD_AFTER_MS - 1).old).toBe(false)
  })
})
