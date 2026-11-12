import { describe, expect, it } from 'vitest'
import type { Aircraft } from './aircraft.ts'
import { bearingDeg, distanceM, type LngLat } from './geo.ts'
import { trafficNear } from './trafficNear.ts'
import { feetToMetres, nauticalMilesToMetres } from './units.ts'

const POINT: LngLat = [-122.39, 37.62]
const north = (nm: number): LngLat => [POINT[0], POINT[1] + nm / 60]

function plane(icao24: string, position: LngLat, altitudeFt: number | null, onGround = false): Aircraft {
  return {
    icao24,
    callsign: icao24.toUpperCase(),
    onGround,
    position,
    registration: null,
    altitudeM: altitudeFt === null ? null : feetToMetres(altitudeFt),
    typeCode: null,
    groundSpeedMps: null,
    trackDeg: null,
    verticalRateMps: null,
  }
}

describe('geo', () => {
  it('measures one minute of latitude as about one nautical mile, due north', () => {
    expect(distanceM(POINT, north(1))).toBeCloseTo(nauticalMilesToMetres(1), -1)
    expect(bearingDeg(POINT, north(1))).toBeCloseTo(0)
    expect(bearingDeg(POINT, [POINT[0] + 0.01, POINT[1]])).toBeCloseTo(90, 0)
  })
})

describe('trafficNear', () => {
  it('lists low airborne aircraft within 2 NM, nearest first', () => {
    const near = trafficNear([plane('aaaaa2', north(1.5), 900), plane('aaaaa1', north(0.5), 500)], POINT, 0)

    expect(near.map((n) => n.aircraft.icao24)).toEqual(['aaaaa1', 'aaaaa2'])
    expect(near[0]?.heightAboveGroundM).toBeCloseTo(feetToMetres(500))
  })

  it('leaves out aircraft that are too far, too high, on the ground or without an altitude', () => {
    const near = trafficNear(
      [
        plane('bbbbb1', north(2.5), 500),
        plane('bbbbb2', north(1), 2500),
        plane('bbbbb3', north(1), 0, true),
        plane('bbbbb4', north(1), null),
      ],
      POINT,
      0,
    )

    expect(near).toEqual([])
  })

  it('measures height from the ground at the point, not from sea level', () => {
    const groundMslM = feetToMetres(1000)
    const near = trafficNear([plane('ccccc1', north(1), 2800), plane('ccccc2', north(1), 3200)], POINT, groundMslM)

    expect(near.map((n) => n.aircraft.icao24)).toEqual(['ccccc1'])
    expect(near[0]?.heightAboveGroundM).toBeCloseTo(feetToMetres(1800))
  })

  it('uses QNH-corrected altitude when an altimeter reading is provided', () => {
    // 1980 ft pressure is under the 2,000 ft AGL cap; +~230 ft from high QNH pushes it out.
    const highQnh = { altimeterPa: 102_180, icao: 'KSFO' }
    expect(trafficNear([plane('ddddd1', north(1), 1980)], POINT, 0).map((n) => n.aircraft.icao24)).toEqual(['ddddd1'])
    expect(trafficNear([plane('ddddd1', north(1), 1980)], POINT, 0, highQnh)).toEqual([])
  })
})
