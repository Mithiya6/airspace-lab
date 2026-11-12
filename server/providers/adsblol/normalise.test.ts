import type { Bounds } from '@common/geo.ts'
import { describe, expect, it } from 'vitest'
import { type RawAircraft, toAircraft, toAircraftList } from './normalise.ts'

const BAY_AREA: Bounds = [
  [-123.2, 36.9],
  [-121.4, 38.4],
]

const raw: RawAircraft = {
  hex: 'A36659',
  flight: 'UPS948  ',
  r: 'N318UP',
  t: 'B763',
  lat: 37.699219,
  lon: -122.210921,
  alt_baro: 1000,
  gs: 100,
  track: 309.81,
  baro_rate: -576,
  seen_pos: 0.3,
}

describe('toAircraft', () => {
  it('converts feet, knots and ft/min to SI and tidies strings', () => {
    expect(toAircraft(raw, BAY_AREA)).toEqual({
      icao24: 'a36659',
      callsign: 'UPS948',
      onGround: false,
      position: [-122.210921, 37.699219],
      registration: 'N318UP',
      altitudeM: expect.closeTo(304.8),
      typeCode: 'B763',
      groundSpeedMps: expect.closeTo(51.444, 3),
      trackDeg: 309.81,
      verticalRateMps: expect.closeTo(-2.926, 3),
    })
  })

  it('turns alt_baro "ground" into onGround with no altitude', () => {
    expect(toAircraft({ ...raw, alt_baro: 'ground' }, BAY_AREA)).toMatchObject({ onGround: true, altitudeM: null })
  })

  it('falls back to true_heading and geom_rate, and wraps 360° to 0°', () => {
    const result = toAircraft({ ...raw, track: null, true_heading: 360, baro_rate: null, geom_rate: 0 }, BAY_AREA)
    expect(result).toMatchObject({ trackDeg: 0, verticalRateMps: 0 })
  })

  it('maps missing or blank fields to null', () => {
    const result = toAircraft({ hex: 'a36659', flight: '   ', lat: 37.7, lon: -122.2 }, BAY_AREA)
    expect(result).toMatchObject({
      callsign: null,
      registration: null,
      altitudeM: null,
      groundSpeedMps: null,
      trackDeg: null,
      verticalRateMps: null,
    })
  })

  it('drops aircraft without a position, with a stale position, or outside the bounds', () => {
    expect(toAircraft({ ...raw, lat: null }, BAY_AREA)).toBeNull()
    expect(toAircraft({ ...raw, seen_pos: 61 }, BAY_AREA)).toBeNull()
    expect(toAircraft({ ...raw, lon: -100 }, BAY_AREA)).toBeNull()
  })

  it('drops aircraft that break our contract instead of passing them on', () => {
    expect(toAircraft({ ...raw, flight: 'TOOLONGCALL' }, BAY_AREA)).toBeNull()
    expect(toAircraft({ ...raw, gs: -5 }, BAY_AREA)).toBeNull()
  })
})

describe('toAircraftList', () => {
  it('skips malformed items and keeps the rest', () => {
    const result = toAircraftList([raw, { hex: 42 }, null, { ...raw, hex: 'a5cdb3' }], BAY_AREA)
    expect(result.map((a) => a.icao24)).toEqual(['a36659', 'a5cdb3'])
  })
})
