import { correctedAltitudeM } from '@common/altitude.ts'
import {
  PASS_BUCKET_MS,
  PASS_BUFFER_M,
  SIGHTING_DELETE_CAP,
  SURFACE_AGL_M,
  utcDayString,
  type Sighting,
} from '@common/ceilingEvidence.ts'
import type { LngLat } from '@common/geo.ts'
import { feetToMetres, hectopascalsToPa } from '@common/units.ts'
import { describe, expect, it } from 'vitest'
import { memoryStore } from './memoryStore.ts'
import type { CellSeed, CollectionRun } from './types.ts'

const corner: LngLat = [-122.25835, 37.50834]
const inside: LngLat = [-122.25418226, 37.51250615]
const aligned = 1_700_000_000_000 - (1_700_000_000_000 % PASS_BUCKET_MS)
const altimeterPa = hectopascalsToPa(1022)

const cell: CellSeed = { southWest: corner, ceilingAglM: 100, groundMslM: 10, nearAirport: null }

function run(runAt: number, ok: boolean, altimeter: { pa: number; icao: string } | null = null): CollectionRun {
  return {
    runAt,
    ok,
    aircraft: 1,
    stored: ok ? 1 : 0,
    error: ok ? null : 'traffic fetch failed',
    altimeterPa: altimeter?.pa ?? null,
    altimeterIcao: altimeter?.icao ?? null,
  }
}

function pass(
  icao24: string,
  observedAt: number,
  altitudeM: number,
  position: LngLat = inside,
  altitudeQnhM: number | null = null,
): Sighting {
  return { icao24, observedAt, altitudeM, position, altitudeQnhM }
}

describe('memoryStore', () => {
  it('counts one aircraft once per 10-minute bucket, and a second aircraft separately', async () => {
    const store = memoryStore()
    await store.upsertCells([cell])
    await store.saveRun(run(aligned, true), [
      pass('abc123', aligned, 200),
      pass('abc123', aligned + 60_000, 180),
      pass('abc124', aligned + 60_000, 210),
      pass('abc123', aligned + PASS_BUCKET_MS, 190),
    ])

    const result = await store.aggregate(aligned, aligned + PASS_BUCKET_MS * 2)
    expect(result.cells).toHaveLength(1)
    expect(result.cells[0]).toMatchObject({
      southWest: corner,
      ceilingAglM: 100,
      passes: 3,
      surfacePasses: 0,
      otherPasses: 3,
      aircraft: 2,
      lowestAglM: 170,
      lastSeen: aligned + PASS_BUCKET_MS,
      nearAirport: null,
    })
    expect(result.passesQnh).toBe(0)
    expect(result.passesPressure).toBe(3)
    expect(result.qnhIcao).toBeNull()
  })

  it('counts with QNH-corrected height at 1022 hPa and reports the station', async () => {
    const store = memoryStore()
    await store.upsertCells([cell])
    // Pressure 150 m stays under the 500 ft pass buffer after the ~72 m QNH lift at 1022 hPa.
    const pressureM = 150
    const qnhM = correctedAltitudeM(pressureM, altimeterPa)
    await store.saveRun(run(aligned, true, { pa: altimeterPa, icao: 'KSFO' }), [
      pass('abc123', aligned, pressureM, inside, qnhM),
    ])

    const result = await store.aggregate(aligned, aligned + PASS_BUCKET_MS)
    expect(result.cells).toHaveLength(1)
    expect(result.cells[0]?.lowestAglM).toBeCloseTo(qnhM - cell.groundMslM)
    expect(result.passesQnh).toBe(1)
    expect(result.passesPressure).toBe(0)
    expect(result.qnhIcao).toBe('KSFO')
  })

  it('falls back to pressure altitude when QNH is missing', async () => {
    const store = memoryStore()
    await store.upsertCells([cell])
    await store.saveRun(run(aligned, true), [pass('abc123', aligned, 200)])

    const result = await store.aggregate(aligned, aligned + PASS_BUCKET_MS)
    expect(result.cells[0]?.lowestAglM).toBe(190)
    expect(result.passesQnh).toBe(0)
    expect(result.passesPressure).toBe(1)
    expect(result.qnhIcao).toBeNull()
  })

  it('keeps a pass exactly at the ceiling plus the 500 ft buffer, and drops one metre above it', async () => {
    const store = memoryStore()
    const ceilingAglM = 40
    const groundMslM = 25
    await store.upsertCells([{ southWest: corner, ceilingAglM, groundMslM, nearAirport: null }])
    const limit = ceilingAglM + PASS_BUFFER_M + groundMslM
    await store.saveRun(run(aligned, true), [
      pass('abc123', aligned, limit),
      pass('abc124', aligned + 1_000, limit + 1),
    ])

    const result = await store.aggregate(aligned, aligned + PASS_BUCKET_MS)
    expect(result.cells).toHaveLength(1)
    expect(result.cells[0]).toMatchObject({
      passes: 1,
      surfacePasses: 0,
      otherPasses: 1,
      aircraft: 1,
      lowestAglM: ceilingAglM + PASS_BUFFER_M,
    })
  })

  it('splits surface passes near an airfield below 200 ft AGL from other passes', async () => {
    const store = memoryStore()
    await store.upsertCells([{ ...cell, nearAirport: 'SFO' }])
    const surfaceAlt = cell.groundMslM + SURFACE_AGL_M - 1
    const otherAlt = cell.groundMslM + SURFACE_AGL_M + feetToMetres(50)
    await store.saveRun(run(aligned, true), [
      pass('abc123', aligned, surfaceAlt),
      pass('abc124', aligned + 1_000, otherAlt),
    ])

    const result = await store.aggregate(aligned, aligned + PASS_BUCKET_MS)
    expect(result.cells[0]).toMatchObject({
      passes: 2,
      surfacePasses: 1,
      otherPasses: 1,
      nearAirport: 'SFO',
    })
  })

  it('counts coverage as distinct minutes, not rows', async () => {
    const store = memoryStore()
    await store.upsertCells([cell])
    const minute = aligned - (aligned % 60_000)
    await store.saveRun(run(minute, true), [])
    await store.saveRun(run(minute + 1_000, true), [])

    const result = await store.aggregate(minute, minute + 60_000)
    expect(result.minutesCollected).toBe(1)
  })

  it('counts only successful runs inside the half-open window', async () => {
    const store = memoryStore()
    await store.upsertCells([cell])
    const windowStart = aligned
    const windowEnd = aligned + 3 * 60_000
    await store.saveRun(run(windowStart - 60_000, true), [])
    await store.saveRun(run(windowStart, true), [pass('abc123', windowStart, 200)])
    await store.saveRun(run(windowStart + 60_000, false), [])
    await store.saveRun(run(windowEnd, true), [pass('abc124', windowEnd, 200)])

    const result = await store.aggregate(windowStart, windowEnd)
    expect(result.minutesCollected).toBe(1)
    expect(result.cells).toHaveLength(1)
    expect(result.cells[0]?.aircraft).toBe(1)
  })

  it('omits a cell with no low pass, and a sighting whose cell was not seeded', async () => {
    const store = memoryStore()
    const quiet: LngLat = [-122.25, 37.45834]
    await store.upsertCells([cell, { southWest: quiet, ceilingAglM: 0, groundMslM: 0, nearAirport: null }])
    await store.saveRun(run(aligned, true), [
      pass('abc123', aligned, cell.ceilingAglM + PASS_BUFFER_M + cell.groundMslM + 50),
      pass('abc124', aligned, 100, [-122.0, 37.0]),
    ])

    const result = await store.aggregate(aligned, aligned + PASS_BUCKET_MS)
    expect(result.minutesCollected).toBe(1)
    expect(result.cells).toEqual([])
  })

  it('joins a sighting to a corner that float error pushed past the grid line', async () => {
    const store = memoryStore()
    const floatCorner: LngLat = [-122.38333333334, 37.5]
    await store.upsertCells([{ southWest: floatCorner, ceilingAglM: 100, groundMslM: 0, nearAirport: null }])
    await store.saveRun(run(aligned, true), [pass('abc123', aligned, 50, [-122.38, 37.5])])

    const result = await store.aggregate(aligned, aligned + 60_000)
    expect(result.cells[0]?.southWest).toEqual(floatCorner)
    expect(result.cells[0]?.passes).toBe(1)
  })

  it('rolls a UTC day twice into the same totals as the sightings aggregate', async () => {
    const store = memoryStore()
    await store.upsertCells([cell])
    const dayStart = Date.UTC(2026, 10, 14)
    await store.saveRun(run(dayStart + 60_000, true, { pa: altimeterPa, icao: 'KSFO' }), [
      pass('abc123', dayStart + 60_000, 50, inside, 48),
    ])
    await store.saveRun(run(dayStart + 120_000, true), [pass('abc124', dayStart + 120_000, 60)])

    await store.rollUpDay('2026-11-14')
    await store.rollUpDay('2026-11-14')
    const fromSightings = await store.aggregate(dayStart, dayStart + 24 * 60 * 60 * 1000)
    const fromDaily = await store.aggregateDaily('7d', dayStart + 24 * 60 * 60 * 1000)

    expect(fromDaily.minutesCollected).toBe(fromSightings.minutesCollected)
    expect(fromDaily.passesQnh).toBe(fromSightings.passesQnh)
    expect(fromDaily.passesPressure).toBe(fromSightings.passesPressure)
    expect(fromDaily.qnhIcao).toBe('KSFO')
    expect(fromDaily.cells).toEqual(fromSightings.cells)
  })

  it('deletes only sightings older than the cutoff', async () => {
    const store = memoryStore()
    await store.upsertCells([cell])
    const cutoff = aligned
    await store.saveRun(run(cutoff - 60_000, true), [pass('old123', cutoff - 60_000, 50)])
    await store.saveRun(run(cutoff, true), [pass('new123', cutoff, 50)])
    await store.rollUpDay(utcDayString(cutoff))

    expect(await store.deleteSightingsBefore(cutoff)).toBe(1)
    const kept = await store.aggregate(cutoff - 60_000, cutoff + 60_000)
    expect(kept.cells[0]?.aircraft).toBe(1)
    expect(kept.cells[0]?.passes).toBe(1)
  })

  it('keeps a day that has no daily coverage row', async () => {
    const store = memoryStore()
    await store.upsertCells([cell])
    const covered = Date.UTC(2026, 10, 1, 0, 1)
    const uncovered = Date.UTC(2026, 10, 2, 0, 1)
    await store.saveRun(run(covered, true), [pass('old123', covered, 50)])
    await store.saveRun(run(uncovered, true), [pass('mid123', uncovered, 50)])
    await store.rollUpDay('2026-11-01')

    expect(await store.deleteSightingsBefore(Date.UTC(2026, 10, 3))).toBe(1)
    const kept = await store.aggregate(Date.UTC(2026, 10, 1), Date.UTC(2026, 10, 3))
    expect(kept.cells[0]?.passes).toBe(1)
    expect(kept.cells[0]?.lastSeen).toBe(uncovered)
  })

  it('deletes at most one night of rows, oldest first', async () => {
    const store = memoryStore()
    await store.upsertCells([cell])
    const dayStart = Date.UTC(2026, 10, 1)
    const rows: Sighting[] = []
    for (let i = 0; i < SIGHTING_DELETE_CAP + 1; i += 1) {
      rows.push(pass(`p${i}`, dayStart + 60_000 + i, 50))
    }
    await store.saveRun(run(dayStart + 60_000, true), rows)
    await store.rollUpDay('2026-11-01')

    expect(await store.deleteSightingsBefore(dayStart + 24 * 60 * 60 * 1000)).toBe(SIGHTING_DELETE_CAP)
    const kept = await store.aggregate(dayStart, dayStart + 24 * 60 * 60 * 1000)
    expect(kept.cells[0]?.passes).toBe(1)
    expect(kept.cells[0]?.lastSeen).toBe(dayStart + 60_000 + SIGHTING_DELETE_CAP)
  })

  it('counts coverage across rolled-up days even when a day has no cells', async () => {
    const store = memoryStore()
    await store.upsertCells([cell])
    const dayA = Date.UTC(2026, 10, 1)
    const dayB = Date.UTC(2026, 10, 2)
    await store.saveRun(run(dayA + 60_000, true), [pass('abc123', dayA + 60_000, 50)])
    await store.saveRun(run(dayB + 60_000, true), [])
    await store.rollUpDay('2026-11-01')
    await store.rollUpDay('2026-11-02')

    const result = await store.aggregateDaily('7d', Date.UTC(2026, 10, 3))
    expect(result.minutesCollected).toBe(2)
    expect(result.cells).toHaveLength(1)
  })
})
