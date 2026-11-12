import { describe, expect, it } from 'vitest'
import { Metar, WeatherSnapshot } from './weather.ts'

const ksfo = {
  icao: 'KSFO',
  observedAt: '2026-11-10T09:56:00Z',
  position: [-122.375, 37.619],
  windDirDeg: 180,
  windSpeedMs: 1.5,
  windGustMs: 5.1,
  visibilityM: 16093,
  visibilityAtLeast: true,
  altimeterPa: 102180,
  temperatureC: 14,
  dewpointC: 11,
  clouds: [{ cover: 'FEW', baseM: 1067 }],
  verticalVisibilityM: null,
  weather: null,
  flightCategory: 'VFR',
  raw: 'KSFO 100956Z 18003KT 10SM FEW035 14/11 A3017',
}

const withoutOptionals = {
  icao: 'KC83',
  observedAt: '2026-11-10T09:56:00Z',
  position: [-121.9, 38.0],
  windDirDeg: null,
  windSpeedMs: null,
  windGustMs: null,
  visibilityM: null,
  visibilityAtLeast: false,
  altimeterPa: null,
  temperatureC: null,
  dewpointC: null,
  clouds: [],
  verticalVisibilityM: null,
  weather: null,
  flightCategory: null,
  raw: 'KC83 100956Z AUTO',
}

describe('Metar', () => {
  it('accepts a valid observation', () => {
    expect(Metar.safeParse(ksfo).success).toBe(true)
  })

  it('accepts an observation with every optional field missing', () => {
    expect(Metar.safeParse(withoutOptionals).success).toBe(true)
  })

  it('accepts an obscured sky layer', () => {
    expect(Metar.safeParse({ ...ksfo, clouds: [{ cover: 'OVX', baseM: 30 }] }).success).toBe(true)
  })

  it('accepts a variable wind', () => {
    expect(Metar.safeParse({ ...ksfo, windDirDeg: 'variable' }).success).toBe(true)
  })

  it('rejects an unknown flight category', () => {
    expect(Metar.safeParse({ ...ksfo, flightCategory: 'VMC' }).success).toBe(false)
  })

  it('rejects a wind direction of 360 or more', () => {
    expect(Metar.safeParse({ ...ksfo, windDirDeg: 360 }).success).toBe(false)
  })

  it('rejects an observation without its raw text', () => {
    expect(Metar.safeParse({ ...ksfo, raw: undefined }).success).toBe(false)
  })
})

describe('WeatherSnapshot', () => {
  it('accepts a snapshot', () => {
    expect(WeatherSnapshot.safeParse({ metars: [ksfo], fetchedAt: '2026-11-10T10:00:00Z' }).success).toBe(true)
  })
})
