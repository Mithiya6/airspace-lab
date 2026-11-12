import { describe, expect, it } from 'vitest'
import type { AirspaceZone } from './airspace.ts'
import { zonesAt } from './airspaceQuery.ts'
import { correctedAltitudeM, mslAltitudeM, nearestAltimeter, STANDARD_PRESSURE_PA } from './altitude.ts'
import { feetToMetres, hectopascalsToPa } from './units.ts'
import type { Metar } from './weather.ts'

const NOW = Date.parse('2026-11-12T08:00:00.000Z')

function metar(overrides: Partial<Metar> & Pick<Metar, 'icao' | 'position'>): Metar {
  return {
    observedAt: '2026-11-12T07:56:00.000Z',
    windDirDeg: 0,
    windSpeedMs: 0,
    windGustMs: null,
    visibilityM: 16093,
    visibilityAtLeast: true,
    altimeterPa: hectopascalsToPa(1013.3),
    temperatureC: 15,
    dewpointC: 10,
    clouds: [],
    verticalVisibilityM: null,
    weather: null,
    flightCategory: 'VFR',
    raw: 'METAR',
    ...overrides,
  }
}

describe('correctedAltitudeM', () => {
  it('leaves pressure altitude unchanged at standard pressure', () => {
    expect(correctedAltitudeM(1000, STANDARD_PRESSURE_PA)).toBe(1000)
  })

  it('adds about 70 m when QNH is 1021.8 hPa', () => {
    // 8.55 hPa × 8.23 m/hPa ≈ 70.4 m near sea level.
    expect(correctedAltitudeM(1000, hectopascalsToPa(1021.8))).toBeCloseTo(1070.4, 1)
  })
})

describe('nearestAltimeter', () => {
  const sfo = metar({
    icao: 'KSFO',
    position: [-122.3656, 37.6196],
    altimeterPa: hectopascalsToPa(1021.8),
  })
  const oak = metar({
    icao: 'KOAK',
    position: [-122.233, 37.7178],
    altimeterPa: hectopascalsToPa(1013.6),
  })

  it('returns the closest fresh station with an altimeter setting', () => {
    const nearSfo: [number, number] = [-122.37, 37.62]
    expect(nearestAltimeter(nearSfo, [oak, sfo], NOW)).toEqual({
      altimeterPa: hectopascalsToPa(1021.8),
      icao: 'KSFO',
    })
  })

  it('returns null when every station is stale', () => {
    const stale = metar({
      icao: 'KSFO',
      position: [-122.3656, 37.6196],
      observedAt: '2026-11-12T05:00:00.000Z',
      altimeterPa: hectopascalsToPa(1021.8),
    })
    expect(nearestAltimeter([-122.37, 37.62], [stale], NOW)).toBeNull()
  })

  it('returns null when every station is farther than 60 km', () => {
    const distant = metar({
      icao: 'KHIO',
      position: [-122.9557, 45.5476],
      altimeterPa: hectopascalsToPa(1013),
    })
    expect(nearestAltimeter([-122.37, 37.62], [distant], NOW)).toBeNull()
  })

  it('skips a station with no altimeter and keeps a usable neighbour', () => {
    const noAltimeter = metar({
      icao: 'KHAF',
      position: [-122.4996, 37.5136],
      altimeterPa: null,
    })
    expect(nearestAltimeter([-122.5, 37.51], [noAltimeter, oak], NOW)).toEqual({
      altimeterPa: hectopascalsToPa(1013.6),
      icao: 'KOAK',
    })
  })
})

describe('mslAltitudeM with zonesAt', () => {
  const CENTRE: [number, number] = [-122.1, 37.7]
  const shelf: AirspaceZone = {
    id: 'b-shelf',
    ident: 'SFO',
    name: 'SFO CLASS B SHELF',
    airspaceClass: 'B',
    floor: { altitudeM: feetToMetres(3000), reference: 'MSL' },
    ceiling: { altitudeM: feetToMetres(10_000), reference: 'MSL', inclusive: true },
    hours: 'continuous',
    polygon: [
      [
        [-122.2, 37.6],
        [-122.0, 37.6],
        [-122.0, 37.8],
        [-122.2, 37.8],
        [-122.2, 37.6],
      ],
    ],
  }

  it('leaves a just-under-floor aircraft outside when there is no METAR', () => {
    const pressureM = feetToMetres(2950)
    expect(mslAltitudeM(pressureM, null)).toBe(pressureM)
    expect(zonesAt([shelf], { position: CENTRE, altitudeM: pressureM, onGround: false })).toEqual([])
  })

  it('pulls that same aircraft inside the shelf when QNH is high', () => {
    const pressureM = feetToMetres(2950)
    const reading = { altimeterPa: hectopascalsToPa(1021.8), icao: 'KSFO' }
    const mslM = mslAltitudeM(pressureM, reading)
    expect(mslM).toBeGreaterThan(feetToMetres(3000))
    expect(zonesAt([shelf], { position: CENTRE, altitudeM: mslM, onGround: false }).map((z) => z.id)).toEqual([
      'b-shelf',
    ])
  })
})
