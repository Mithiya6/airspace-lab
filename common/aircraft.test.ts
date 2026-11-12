import { describe, expect, it } from 'vitest'
import { Aircraft } from './aircraft.ts'

const validAircraft = {
  icao24: 'a36659',
  callsign: 'UPS948',
  onGround: false,
  position: [-122.21, 37.69],
  registration: 'N318UP',
  altitudeM: 7.6,
  typeCode: 'B763',
  groundSpeedMps: 68.3,
  trackDeg: 309.8,
  verticalRateMps: -2.9,
}

describe('Aircraft', () => {
  it('accepts a valid aircraft', () => {
    expect(Aircraft.safeParse(validAircraft).success).toBe(true)
  })

  it('rejects a negative speed', () => {
    expect(Aircraft.safeParse({ ...validAircraft, groundSpeedMps: -5 }).success).toBe(false)
  })
})
