import { describe, expect, it } from 'vitest'
import type { LngLat } from './geo.ts'
import { isOverPoint, restrictionsAt, verticalFit } from './restrictionQuery.ts'
import type { Restriction } from './restrictions.ts'
import { feetToMetres, nauticalMilesToMetres } from './units.ts'

const ORACLE_PARK: LngLat = [-122.3897, 37.7784]

// FDC NOTAM 4/3621: 3 NM around the stadium, surface up to and including 3,000 ft AGL.
const oraclePark: Restriction = {
  id: 'stadium-oracle',
  kind: 'stadium',
  name: 'Oracle Park',
  floor: { reference: 'SFC' },
  ceiling: { reference: 'AGL', altitudeM: feetToMetres(3000), inclusive: true },
  schedule: { type: 'event' },
  geometry: { type: 'circle', center: ORACLE_PARK, radiusM: nauticalMilesToMetres(3) },
}

// R-2531 near Livermore as the FAA layer has it: surface up to but not including 4,000 ft MSL.
const r2531: Restriction = {
  id: 'sua-r2531',
  kind: 'sua',
  suaType: 'R',
  name: 'R-2531',
  floor: { reference: 'SFC' },
  ceiling: { reference: 'MSL', altitudeM: feetToMetres(4000), inclusive: false },
  schedule: { type: 'part-time', text: '1000 - 2050, MON - FRI' },
  geometry: {
    type: 'polygon',
    polygon: [
      [
        [-121.5089, 37.65778],
        [-121.51918, 37.64723],
        [-121.56862, 37.65084],
        [-121.56279, 37.67612],
        [-121.52585, 37.67917],
        [-121.5089, 37.65778],
      ],
    ],
  },
}
const INSIDE_R2531: LngLat = [-121.535, 37.663]

// Beale AFB's TFR 6/2547: from 4,100 ft MSL up to FL180.
const beale: Restriction = {
  id: 'tfr-6/2547-1759',
  kind: 'tfr',
  notamId: '6/2547',
  name: 'Beale AFB',
  floor: { reference: 'MSL', altitudeM: feetToMetres(4100) },
  ceiling: { reference: 'STD', altitudeM: feetToMetres(18_000), inclusive: true },
  schedule: { type: 'window', periods: [{ from: '2026-11-01T10:00:00Z', to: '2027-03-14T09:59:00Z', daily: null }] },
  geometry: r2531.geometry,
}

const at = (heightFeet: number, groundFeet: number | null) => ({
  heightAglM: feetToMetres(heightFeet),
  groundMslM: groundFeet === null ? null : feetToMetres(groundFeet),
})

describe('isOverPoint', () => {
  it('measures a circle by distance: 2.9 NM east of the stadium is in, 3.1 NM is out', () => {
    const east = (nm: number): LngLat => [ORACLE_PARK[0] + nauticalMilesToMetres(nm) / (111_320 * Math.cos((37.7784 * Math.PI) / 180)), ORACLE_PARK[1]]

    expect(isOverPoint(oraclePark, east(2.9))).toBe(true)
    expect(isOverPoint(oraclePark, east(3.1))).toBe(false)
  })

  it('uses the outline for a polygon', () => {
    expect(isOverPoint(r2531, INSIDE_R2531)).toBe(true)
    expect(isOverPoint(r2531, ORACLE_PARK)).toBe(false)
  })
})

describe('verticalFit', () => {
  it('compares AGL limits with the drone’s AGL height, with no ground height needed', () => {
    expect(verticalFit(oraclePark, at(200, null))).toBe('inside')
    expect(verticalFit(oraclePark, at(3000, null))).toBe('inside')
    expect(verticalFit(oraclePark, at(3500, null))).toBe('outside')
  })

  it('stands the drone on the ground for MSL limits, and keeps "up to but not including"', () => {
    expect(verticalFit(r2531, at(400, 600))).toBe('inside')
    expect(verticalFit(r2531, at(400, 3600))).toBe('outside')
  })

  it('says "unknown", never "outside", when an MSL limit needs a ground height it does not have', () => {
    expect(verticalFit(r2531, at(400, null))).toBe('unknown')
  })

  it('puts a drone below a floor above sea level outside', () => {
    expect(verticalFit(beale, at(400, 100))).toBe('outside')
    expect(verticalFit(beale, at(400, 3800))).toBe('inside')
  })
})

describe('restrictionsAt', () => {
  it('lists what contains the height, TFRs first, and drops what is above or below it', () => {
    const found = restrictionsAt([r2531, beale], INSIDE_R2531, at(400, 3800))
    expect(found.map(({ restriction, fit }) => [restriction.id, fit])).toEqual([['tfr-6/2547-1759', 'inside']])

    const low = restrictionsAt([r2531, beale], INSIDE_R2531, at(400, 600))
    expect(low.map(({ restriction }) => restriction.id)).toEqual(['sua-r2531'])
  })
})
