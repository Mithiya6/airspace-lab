import type { Aircraft } from '@common/aircraft.ts'
import { feetToMetres } from '@common/units.ts'
import { describe, expect, it } from 'vitest'
import { altitudeBand } from './altitude.ts'
import { formatAltitude, formatDataTag } from './format.ts'

const base: Aircraft = {
  icao24: 'a36659',
  callsign: 'UPS948',
  onGround: false,
  position: [-122.21, 37.69],
  registration: 'N318UP',
  altitudeM: feetToMetres(650),
  typeCode: 'B763',
  groundSpeedMps: 72.5,
  trackDeg: 310,
  verticalRateMps: -2.9,
}

const at = (feet: number): Aircraft => ({ ...base, altitudeM: feetToMetres(feet) })

describe('altitudeBand', () => {
  it('puts each altitude in its band, with the upper limit in the next band up', () => {
    expect(altitudeBand(at(999))).toBe('low')
    expect(altitudeBand(at(1000))).toBe('mid')
    expect(altitudeBand(at(4999))).toBe('mid')
    expect(altitudeBand(at(5000))).toBe('high')
    expect(altitudeBand(at(18000))).toBe('cruise')
  })

  it('treats on-ground and unknown altitude as ground', () => {
    expect(altitudeBand({ ...base, onGround: true, altitudeM: null })).toBe('ground')
    expect(altitudeBand({ ...base, altitudeM: null })).toBe('ground')
  })
})

describe('formatDataTag', () => {
  it('writes callsign, altitude in hundreds of feet and speed in knots', () => {
    expect(formatDataTag(base)).toBe('UPS948 007 141kt')
    expect(formatDataTag(at(37000))).toBe('UPS948 370 141kt')
  })

  it('marks aircraft on the ground and unknown values', () => {
    expect(formatDataTag({ ...base, onGround: true, altitudeM: null })).toBe('UPS948 GND')
    expect(formatDataTag({ ...base, altitudeM: null, groundSpeedMps: null })).toBe('UPS948 ---')
  })

  it('never writes a negative altitude', () => {
    expect(formatDataTag(at(-300))).toBe('UPS948 000 141kt')
  })
})

describe('formatAltitude', () => {
  it('writes feet from 50 ft up', () => {
    expect(formatAltitude(at(50))).toBe('50 ft')
    expect(formatAltitude(at(1250))).toBe('1,250 ft')
  })

  it('shows readings near or below sea level as ~sea level, never a negative number', () => {
    for (const feet of [-300, 0, 49]) expect(formatAltitude(at(feet))).toBe('~sea level')
  })

  it('keeps on-ground and unknown altitude as they were', () => {
    expect(formatAltitude({ ...base, onGround: true })).toBe('On ground')
    expect(formatAltitude({ ...base, altitudeM: null })).toBeNull()
  })
})
