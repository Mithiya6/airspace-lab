import { describe, expect, it } from 'vitest'
import { Aircraft, TrafficSnapshot } from './aircraft.ts'
import {
  CeilingEvidence,
  COLLECT_MAX_MSL_M,
  EVIDENCE_WINDOW_MS,
  EVIDENCE_WINDOW_MS_BY,
  PASS_BUCKET_MS,
  PASS_BUFFER_M,
  SIGHTING_DELETE_CAP,
  SIGHTINGS_RETENTION_MS,
  STORE_MARGIN_M,
  SURFACE_AGL_M,
  cellKey,
  cellKeyFromCorner,
  evidenceWindowMs,
  parseCellIndex,
  toStorePasses,
  toSightings,
  utcDayStartMs,
  utcDayString,
  type CellIndex,
  type Sighting,
} from './ceilingEvidence.ts'
import type { LngLat } from './geo.ts'
import { REGIONS } from './regions.ts'
import { feetToMetres } from './units.ts'

describe('cell keys', () => {
  it('puts a point exactly on a 30″ line in the cell to the east', () => {
    expect(cellKey([-122.25, 37.5])).toBe('-14670:4500')
    expect(cellKey([-122.2500001, 37.5])).toBe('-14671:4500')
  })

  it('matches a float-rounded corner to a point inside the cell', () => {
    const corner: LngLat = [-122.38333333334, 37.5]
    const inside: LngLat = [-122.38, 37.5]
    expect(cellKeyFromCorner(corner)).toBe(cellKey(inside))
    expect(cellKey(corner)).not.toBe(cellKeyFromCorner(corner))
  })

  it('matches a real San Carlos corner to the FAA centre inside that cell', () => {
    const corner: LngLat = [-122.25835, 37.50834]
    const centre: LngLat = [-122.25418226, 37.51250615]
    expect(cellKeyFromCorner(corner)).toBe(cellKey(centre))
  })
})

describe('windows', () => {
  it('stores the collection limits from the plan', () => {
    expect(COLLECT_MAX_MSL_M).toBeCloseTo(feetToMetres(3_000))
    expect(PASS_BUFFER_M).toBeCloseTo(feetToMetres(500))
    expect(PASS_BUCKET_MS).toBe(10 * 60 * 1000)
    expect(EVIDENCE_WINDOW_MS).toBe(24 * 60 * 60 * 1000)
    expect(EVIDENCE_WINDOW_MS_BY['24h']).toBe(EVIDENCE_WINDOW_MS)
    expect(evidenceWindowMs('7d')).toBe(7 * 24 * 60 * 60 * 1000)
    expect(evidenceWindowMs('30d')).toBe(30 * 24 * 60 * 60 * 1000)
    expect(SIGHTINGS_RETENTION_MS).toBe(7 * 24 * 60 * 60 * 1000)
    expect(SIGHTING_DELETE_CAP).toBe(20_000)
    expect(STORE_MARGIN_M).toBeCloseTo(feetToMetres(1_000))
    expect(STORE_MARGIN_M).toBeGreaterThan(PASS_BUFFER_M)
    expect(SURFACE_AGL_M).toBeCloseTo(feetToMetres(200))
  })

  it('rounds instants to UTC calendar days', () => {
    expect(utcDayString(Date.UTC(2026, 10, 15, 23, 59, 59))).toBe('2026-11-15')
    expect(utcDayStartMs('2026-11-15')).toBe(Date.UTC(2026, 10, 15))
  })
})

function aircraft(overrides: {
  icao24?: string
  onGround?: boolean
  position?: LngLat
  altitudeM?: number | null
}): Aircraft {
  return Aircraft.parse({
    icao24: 'abc123',
    callsign: null,
    onGround: false,
    position: [-122.3, 37.6],
    registration: null,
    altitudeM: feetToMetres(1_000),
    typeCode: null,
    groundSpeedMps: null,
    trackDeg: null,
    verticalRateMps: null,
    ...overrides,
  })
}

function snapshot(list: Aircraft[]): TrafficSnapshot {
  return TrafficSnapshot.parse({
    time: '2026-11-07T12:00:00.000Z',
    source: 'fixture',
    aircraft: list,
  })
}

describe('toSightings', () => {
  const bounds = REGIONS.sfbay.dataBounds
  const observedAt = 1_700_000_000_000

  it('drops aircraft on the ground, above 3,000 ft, without an altitude, or outside the region', () => {
    const kept = aircraft({})
    const result = toSightings(
      snapshot([
        kept,
        aircraft({ icao24: 'abc124', onGround: true }),
        aircraft({ icao24: 'abc125', altitudeM: null }),
        aircraft({ icao24: 'abc126', altitudeM: COLLECT_MAX_MSL_M + 0.01 }),
        aircraft({ icao24: 'abc127', position: [-120, 37.6] }),
      ]),
      bounds,
      observedAt,
    )
    expect(result).toEqual([
      {
        observedAt,
        icao24: 'abc123',
        position: kept.position,
        altitudeM: kept.altitudeM,
        altitudeQnhM: null,
      },
    ])
  })

  it('keeps an aircraft exactly at 3,000 ft and exactly on the region corner', () => {
    const corner = bounds[0]
    const result = toSightings(
      snapshot([aircraft({ position: corner, altitudeM: COLLECT_MAX_MSL_M })]),
      bounds,
      observedAt,
    )
    expect(result).toHaveLength(1)
    expect(result[0]?.altitudeM).toBe(COLLECT_MAX_MSL_M)
    expect(result[0]?.position).toEqual(corner)
  })
})

describe('CeilingEvidence', () => {
  const southWest: LngLat = [-122.25835, 37.50834]
  const cell = {
    southWest,
    ceilingAglM: 0,
    passes: 2,
    surfacePasses: 0,
    otherPasses: 2,
    aircraft: 1,
    lowestAglM: -20,
    lastSeen: 1_000,
    nearAirport: null,
  }
  const valid = {
    region: 'sfbay',
    window: '24h' as const,
    windowStart: 0,
    windowEnd: 60_000,
    minutesExpected: 1,
    minutesCollected: 1,
    passesQnh: 0,
    passesPressure: 2,
    qnhIcao: null,
    cells: [cell],
  }

  it('accepts a cell whose lowest pass is below the stored ground', () => {
    expect(CeilingEvidence.safeParse(valid).success).toBe(true)
  })

  it('rejects a bad region, a reversed window, and a pass count that is not a positive integer', () => {
    expect(CeilingEvidence.safeParse({ ...valid, region: 'gulf' }).success).toBe(false)
    expect(CeilingEvidence.safeParse({ ...valid, windowStart: 10, windowEnd: 9 }).success).toBe(false)
    expect(CeilingEvidence.safeParse({ ...valid, cells: [{ ...cell, passes: 0 }] }).success).toBe(false)
    expect(CeilingEvidence.safeParse({ ...valid, cells: [{ ...cell, passes: 1.5 }] }).success).toBe(false)
    expect(CeilingEvidence.safeParse({ ...valid, cells: [{ ...cell, passes: 1, aircraft: 2 }] }).success).toBe(false)
  })

  it('rejects a cell whose surface and other counts do not add up to passes', () => {
    expect(
      CeilingEvidence.safeParse({
        ...valid,
        cells: [{ ...cell, passes: 2, surfacePasses: 1, otherPasses: 0 }],
      }).success,
    ).toBe(false)
  })

  it('allows zero surface or other when the other split field carries the total', () => {
    expect(
      CeilingEvidence.safeParse({
        ...valid,
        cells: [{ ...cell, passes: 2, surfacePasses: 2, otherPasses: 0, nearAirport: 'SFO' }],
      }).success,
    ).toBe(true)
  })
})

describe('parseCellIndex', () => {
  it('accepts an object of finite, non-negative pairs', () => {
    expect(parseCellIndex({ '-14670:4490': [0, 4.5], '-14671:4501': [15.24, 0] })).toEqual({
      '-14670:4490': [0, 4.5],
      '-14671:4501': [15.24, 0],
    })
  })

  it('rejects a value that is not pairs of finite, non-negative numbers', () => {
    expect(() => parseCellIndex(null)).toThrow(/cell index is not an object/)
    expect(() => parseCellIndex([])).toThrow(/cell index is not an object/)
    expect(() => parseCellIndex({ a: [1] })).toThrow(/cell index entry a/)
    expect(() => parseCellIndex({ a: [-1, 0] })).toThrow(/cell index entry a/)
    expect(() => parseCellIndex({ a: [Number.POSITIVE_INFINITY, 0] })).toThrow(/cell index entry a/)
    expect(() => parseCellIndex({ a: ['0', 1] })).toThrow(/cell index entry a/)
  })
})

describe('toStorePasses', () => {
  const inside: LngLat = [-122.25418226, 37.51250615]
  const ceilingAglM = 15.24
  const groundMslM = 3
  const index: CellIndex = { [cellKey(inside)]: [ceilingAglM, groundMslM] }
  const limit = groundMslM + ceilingAglM + STORE_MARGIN_M

  function sighting(
    altitudeM: number,
    altitudeQnhM: number | null = null,
    position: LngLat = inside,
  ): Sighting {
    return { observedAt: 1_700_000_000_000, icao24: 'abc123', position, altitudeM, altitudeQnhM }
  }

  it('keeps a sighting exactly at the ceiling plus the 1,000 ft margin', () => {
    expect(toStorePasses([sighting(limit)], index)).toEqual([sighting(limit)])
  })

  it('drops a sighting one metre above the margin, and one outside the grid', () => {
    const elsewhere: LngLat = [-122, 37.5]
    expect(toStorePasses([sighting(limit + 1), sighting(limit, null, elsewhere)], index)).toEqual([])
  })

  it('matches a full cell index when only the run’s keys are present', () => {
    const elsewhere: LngLat = [-122, 37.5]
    const full: CellIndex = {
      ...index,
      [cellKey(elsewhere)]: [30, 10],
      '999:999': [0, 0],
    }
    const keyed: CellIndex = {
      [cellKey(inside)]: [ceilingAglM, groundMslM],
      [cellKey(elsewhere)]: [30, 10],
    }
    const sightings = [sighting(limit), sighting(20, null, elsewhere)]
    expect(toStorePasses(sightings, keyed)).toEqual(toStorePasses(sightings, full))
  })

  it('uses QNH height when present so a corrected pass inside the margin is kept', () => {
    const pressureHigh = limit + 40
    const corrected = limit
    expect(toStorePasses([sighting(pressureHigh)], index)).toEqual([])
    expect(toStorePasses([sighting(pressureHigh, corrected)], index)).toEqual([sighting(pressureHigh, corrected)])
  })

  it('drops a pass whose corrected height is above the margin even when pressure was inside', () => {
    const pressureOk = limit
    const correctedHigh = limit + 40
    expect(toStorePasses([sighting(pressureOk)], index)).toEqual([sighting(pressureOk)])
    expect(toStorePasses([sighting(pressureOk, correctedHigh)], index)).toEqual([])
  })
})

