import { describe, expect, it } from 'vitest'
import {
  RawSpecialUseAirspace,
  type RawSecurityArea,
  type RawStadium,
  toRestrictionList,
  toSecurityArea,
  toSpecialUseAirspace,
  toStadium,
} from './normalise.ts'
import type { z } from 'zod'

const ring: [number, number][] = [
  [-121.5089, 37.65778],
  [-121.51918, 37.64723],
  [-121.56862, 37.65084],
  [-121.5089, 37.65778],
]

// Field values below are as the FAA layers published them on 3 Nov 2026.
function stadium(properties: Partial<z.infer<typeof RawStadium>['properties']> = {}): z.infer<typeof RawStadium> {
  return {
    geometry: { type: 'Point', coordinates: [-122.3897, 37.7784] },
    properties: { GLOBAL_ID: '27ED65A8', NAME: 'Oracle Park', STATUS_CODE: 'Open', ...properties },
  }
}

function securityArea(properties: Partial<z.infer<typeof RawSecurityArea>['properties']> = {}): z.infer<typeof RawSecurityArea> {
  return {
    geometry: { type: 'Polygon', coordinates: [ring] },
    properties: {
      FAA_ID: '20180406-DOD-Military Ocean Terminal Concord 2',
      Facility: 'Military Ocean Terminal Concord 2',
      Floor: 'Surface',
      Ceiling: "400' AGL",
      ...properties,
    },
  }
}

type RawSua = z.infer<typeof RawSpecialUseAirspace>

function sua(properties: Partial<RawSua['properties']> = {}, geometry?: RawSua['geometry']): RawSua {
  return {
    geometry: geometry ?? { type: 'Polygon', coordinates: [ring] },
    properties: {
      GLOBAL_ID: '9112F50D',
      NAME: 'R-2531',
      TYPE_CODE: 'R',
      UPPER_DESC: 'TNI',
      UPPER_VAL: '4000',
      UPPER_UOM: 'FT',
      UPPER_CODE: 'MSL',
      LOWER_VAL: '0',
      LOWER_UOM: 'FT',
      LOWER_CODE: 'SFC',
      TIMESOFUSE: '1000 - 2050, MON - FRI; SAT - SUN, BY NOTAM 24 HOURS IN ADVANCE',
      ...properties,
    },
  }
}

describe('toStadium', () => {
  it('turns the published point into the NOTAM’s 3 NM circle up to 3,000 ft AGL, during events', () => {
    const [restriction] = toStadium(stadium())

    expect(restriction).toMatchObject({
      kind: 'stadium',
      name: 'Oracle Park',
      floor: { reference: 'SFC' },
      ceiling: { reference: 'AGL', inclusive: true },
      schedule: { type: 'event' },
      geometry: { type: 'circle', center: [-122.3897, 37.7784], radiusM: 5556 },
    })
    expect(restriction?.ceiling?.altitudeM).toBeCloseTo(914.4)
  })

  it('skips a venue that is not open', () => {
    expect(toStadium(stadium({ STATUS_CODE: 'Closed' }))).toEqual([])
  })
})

describe('toSecurityArea', () => {
  it('reads "Surface" to "400\' AGL" as a part-time area with no published hours', () => {
    const [restriction] = toSecurityArea(securityArea())

    expect(restriction).toMatchObject({
      kind: 'security',
      floor: { reference: 'SFC' },
      ceiling: { reference: 'AGL', inclusive: true },
      schedule: { type: 'part-time', text: null },
    })
    expect(restriction?.ceiling?.altitudeM).toBeCloseTo(121.92)
  })

  it.each([
    ['a ceiling in another format', { Ceiling: '400 ft MSL' }],
    ['a floor above the surface', { Floor: "200' AGL" }],
  ])('skips %s rather than guessing', (_label, properties) => {
    expect(toSecurityArea(securityArea(properties))).toEqual([])
  })
})

describe('toSpecialUseAirspace', () => {
  it('reads a restricted area: surface to 4,000 ft MSL, not including, with its hours as written', () => {
    const [restriction] = toSpecialUseAirspace(sua())

    expect(restriction).toMatchObject({
      kind: 'sua',
      suaType: 'R',
      name: 'R-2531',
      floor: { reference: 'SFC' },
      ceiling: { reference: 'MSL', inclusive: false },
      schedule: { type: 'part-time', text: '1000 - 2050, MON - FRI; SAT - SUN, BY NOTAM 24 HOURS IN ADVANCE' },
    })
    expect(restriction?.ceiling?.altitudeM).toBeCloseTo(1219.2)
  })

  it('keeps flight levels as standard-pressure heights, not sea-level ones (W-285C: 19,000 ft MSL to FL450)', () => {
    const [restriction] = toSpecialUseAirspace(
      sua({ TYPE_CODE: 'W', UPPER_DESC: 'TI', UPPER_VAL: '450', UPPER_UOM: 'FL', UPPER_CODE: 'STD', LOWER_VAL: '19000', LOWER_CODE: 'MSL' }),
    )

    expect(restriction?.floor).toEqual({ reference: 'MSL', altitudeM: expect.closeTo(5791.2) })
    expect(restriction?.ceiling).toEqual({ reference: 'STD', altitudeM: expect.closeTo(13_716), inclusive: true })
  })

  it('reads "UNLTD" as no upper limit', () => {
    expect(toSpecialUseAirspace(sua({ UPPER_CODE: 'UNLTD', UPPER_VAL: null, UPPER_UOM: null }))[0]?.ceiling).toBeNull()
  })

  it.each([
    ['CONTINUOUS', { type: 'continuous' }],
    ['Cont', { type: 'continuous' }],
    ['CONTINUOUS, MON - FRI; OTHER TIMES BY NOTAM', { type: 'part-time', text: 'CONTINUOUS, MON - FRI; OTHER TIMES BY NOTAM' }],
    ['0700 - 0000, MON - FRI, %MAXIMUM 2 PERIODS', { type: 'part-time', text: '0700 - 0000, MON - FRI, MAXIMUM 2 PERIODS' }],
    [null, { type: 'part-time', text: null }],
  ])('reads times of use %j', (timesOfUse, schedule) => {
    expect(toSpecialUseAirspace(sua({ TIMESOFUSE: timesOfUse }))[0]?.schedule).toEqual(schedule)
  })

  it('splits a MultiPolygon into one restriction per part', () => {
    const parts = toSpecialUseAirspace(sua({}, { type: 'MultiPolygon', coordinates: [[ring], [ring]] }))
    expect(parts.map((r) => r.id)).toEqual(['sua-9112F50D-0', 'sua-9112F50D-1'])
  })

  it.each([
    ['an unknown type', { TYPE_CODE: 'X' }],
    ['metres', { UPPER_UOM: 'M' }],
    ['a ceiling that is not a number', { UPPER_VAL: 'HIGH' }],
  ])('skips %s', (_label, properties) => {
    expect(toSpecialUseAirspace(sua(properties))).toEqual([])
  })
})

describe('toRestrictionList', () => {
  it('keeps the valid items and drops malformed ones', () => {
    expect(toRestrictionList([sua(), { hello: 'world' }, null], RawSpecialUseAirspace, toSpecialUseAirspace)).toHaveLength(1)
  })
})
