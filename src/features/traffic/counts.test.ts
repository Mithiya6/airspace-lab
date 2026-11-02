import type { Aircraft } from '@common/aircraft.ts'
import { describe, expect, it } from 'vitest'
import { countByState } from './counts.ts'
import { formatAge } from './format.ts'

const base: Aircraft = {
  icao24: 'a00000',
  callsign: 'BASE1',
  onGround: false,
  position: [-122.2, 37.6],
  registration: null,
  altitudeM: 1000,
  typeCode: 'A320',
  groundSpeedMps: 120,
  trackDeg: 90,
  verticalRateMps: 0,
}

describe('countByState', () => {
  const aircraft: Aircraft[] = [
    base,
    { ...base, icao24: 'a00001', onGround: true, altitudeM: null },
    { ...base, icao24: 'a00002', altitudeM: null },
    { ...base, icao24: 'a00003', onGround: true, altitudeM: 5 },
  ]

  it('counts an airborne aircraft without an altitude apart, never as on the ground', () => {
    expect(countByState(aircraft)).toEqual({ airborne: 1, onGround: 2, noAltitude: 1 })
  })

  it('always adds up to the total', () => {
    const { airborne, onGround, noAltitude } = countByState(aircraft)
    expect(airborne + onGround + noAltitude).toBe(aircraft.length)
  })
})

describe('formatAge', () => {
  it('uses the largest whole unit', () => {
    expect(formatAge(45_000)).toBe('45 s')
    expect(formatAge(3 * 60_000 + 10_000)).toBe('3 min')
    expect(formatAge(2 * 3_600_000)).toBe('2 h')
    expect(formatAge(-500)).toBe('0 s')
  })
})
