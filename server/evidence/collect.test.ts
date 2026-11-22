import { TrafficSnapshot } from '@common/aircraft.ts'
import { correctedAltitudeM, type AltimeterReading } from '@common/altitude.ts'
import { cellKey, STORE_MARGIN_M, type CellIndex, type Sighting } from '@common/ceilingMath.ts'
import type { LngLat } from '@common/geoMath.ts'
import { REGIONS } from '@common/regions.ts'
import { hectopascalsToPa } from '@common/units.ts'
import { describe, expect, it, vi } from 'vitest'
import { collectEvidence } from './collect.ts'
import { memoryStore } from './memoryStore.ts'
import type { CellSeed, CollectionRun, EvidenceStore } from './types.ts'

const inside: LngLat = [-122.25418226, 37.51250615]
const runAt = 1_762_531_200_000
const bounds = REGIONS.sfbay.dataBounds
const cell: CellSeed = {
  southWest: [-122.25835, 37.50834],
  ceilingAglM: 15.24,
  groundMslM: 3,
  nearAirport: null,
}
const altimeterPa = hectopascalsToPa(1022)
const cellIndex: CellIndex = { [cellKey(inside)]: [cell.ceilingAglM, cell.groundMslM] }

function snapshot(altitudes: number[], positions: LngLat[] = []): TrafficSnapshot {
  return TrafficSnapshot.parse({
    time: '2026-11-07T12:00:00.000Z',
    source: 'fixture',
    aircraft: altitudes.map((altitudeM, index) => ({
      icao24: `abc12${index}`,
      callsign: null,
      onGround: false,
      position: positions[index] ?? inside,
      registration: null,
      altitudeM,
      typeCode: null,
      groundSpeedMps: null,
      trackDeg: null,
      verticalRateMps: null,
    })),
  })
}

function lowFrom(altitudes: number[], positions: LngLat[] = []) {
  const snap = snapshot(altitudes, positions)
  return {
    aircraft: snap.aircraft.length,
    sightings: snap.aircraft.map((aircraft) => ({
      observedAt: runAt,
      icao24: aircraft.icao24,
      position: aircraft.position,
      altitudeM: aircraft.altitudeM as number,
      altitudeQnhM: null,
    })),
  }
}

const ksfo: AltimeterReading = { altimeterPa, icao: 'KSFO' }

function noAltimeter(): Promise<AltimeterReading | null> {
  return Promise.resolve(null)
}

function recordingStore(): EvidenceStore & { runs: CollectionRun[]; saved: Sighting[][] } {
  const runs: CollectionRun[] = []
  const saved: Sighting[][] = []
  return {
    runs,
    saved,
    async saveRun(run, sightings) {
      runs.push(run)
      saved.push([...sightings])
    },
    async upsertCells() {},
    async aggregate() {
      return { minutesCollected: 0, passesQnh: 0, passesPressure: 0, qnhIcao: null, cells: [] }
    },
    async aggregateDaily() {
      return { minutesCollected: 0, passesQnh: 0, passesPressure: 0, qnhIcao: null, cells: [] }
    },
    async rollUpDay() {},
    async deleteSightingsBefore() {
      return 0
    },
  }
}

describe('collectEvidence', () => {
  it('records a failed run when the traffic fetch throws, and does not look up cells or the altimeter', async () => {
    const store = recordingStore()
    const lookupCells = vi.fn(() => Promise.resolve(cellIndex))
    const getAltimeter = vi.fn(() => Promise.resolve(ksfo))
    await collectEvidence({
      store,
      bounds,
      runAt,
      getLowSightings: () => Promise.reject(new Error('adsb.lol responded 502')),
      getAltimeter,
      lookupCells,
    })

    expect(lookupCells).not.toHaveBeenCalled()
    expect(getAltimeter).not.toHaveBeenCalled()
    expect(store.runs[0]).toMatchObject({
      ok: false,
      error: 'adsb.lol responded 502',
      altimeterPa: null,
      altimeterIcao: null,
    })
  })

  it('does not look up cells or the altimeter when there are no low sightings', async () => {
    const store = recordingStore()
    const lookupCells = vi.fn(() => Promise.resolve(cellIndex))
    const getAltimeter = vi.fn(noAltimeter)
    await collectEvidence({
      store,
      bounds,
      runAt,
      getLowSightings: () => Promise.resolve({ aircraft: 0, sightings: [] }),
      getAltimeter,
      lookupCells,
    })

    expect(lookupCells).not.toHaveBeenCalled()
    expect(getAltimeter).not.toHaveBeenCalled()
    expect(store.runs[0]).toMatchObject({
      ok: true,
      aircraft: 0,
      stored: 0,
      altimeterPa: null,
      altimeterIcao: null,
    })
  })

  it('looks up the distinct cell keys for the low sightings', async () => {
    const store = recordingStore()
    const lookupCells = vi.fn(() => Promise.resolve(cellIndex))
    const elsewhere: LngLat = [-122, 37.5]
    await collectEvidence({
      store,
      bounds,
      runAt,
      getLowSightings: () => Promise.resolve(lowFrom([100, 100], [inside, elsewhere])),
      getAltimeter: noAltimeter,
      lookupCells,
    })

    expect(lookupCells).toHaveBeenCalledWith([cellKey(inside), cellKey(elsewhere)])
  })

  it('records a failed run when lookupCells throws, and does not call the altimeter', async () => {
    const store = recordingStore()
    const getAltimeter = vi.fn(noAltimeter)
    await collectEvidence({
      store,
      bounds,
      runAt,
      getLowSightings: () => Promise.resolve(lowFrom([100])),
      getAltimeter,
      lookupCells: () => Promise.reject(new Error('D1 unavailable')),
    })

    expect(getAltimeter).not.toHaveBeenCalled()
    expect(store.runs[0]).toMatchObject({
      ok: false,
      error: 'D1 unavailable',
      altimeterPa: null,
      altimeterIcao: null,
    })
  })

  it('stores candidates stamped with scheduledTime, and drops the rest', async () => {
    const store = recordingStore()
    const limit = cell.groundMslM + cell.ceilingAglM + STORE_MARGIN_M
    const elsewhere: LngLat = [-122, 37.5]
    await collectEvidence({
      store,
      bounds,
      runAt,
      getLowSightings: () => Promise.resolve(lowFrom([limit, limit + 1, limit], [inside, inside, elsewhere])),
      getAltimeter: noAltimeter,
      lookupCells: () => Promise.resolve(cellIndex),
    })

    expect(store.runs[0]).toMatchObject({
      runAt,
      ok: true,
      aircraft: 3,
      stored: 1,
      error: null,
      altimeterPa: null,
      altimeterIcao: null,
    })
    expect(store.saved[0]).toEqual([
      { observedAt: runAt, icao24: 'abc120', position: inside, altitudeM: limit, altitudeQnhM: null },
    ])
  })

  it('stores QNH-corrected height at 1022 hPa and the station on the run', async () => {
    const store = recordingStore()
    const pressureM = 100
    await collectEvidence({
      store,
      bounds,
      runAt,
      getLowSightings: () => Promise.resolve(lowFrom([pressureM])),
      getAltimeter: () => Promise.resolve(ksfo),
      lookupCells: () => Promise.resolve(cellIndex),
    })

    expect(store.runs[0]).toMatchObject({
      ok: true,
      altimeterPa,
      altimeterIcao: 'KSFO',
    })
    expect(store.saved[0]).toEqual([
      {
        observedAt: runAt,
        icao24: 'abc120',
        position: inside,
        altitudeM: pressureM,
        altitudeQnhM: correctedAltitudeM(pressureM, altimeterPa),
      },
    ])
  })

  it('stores nothing when every in-grid sighting is above the margin after QNH', async () => {
    const store = recordingStore()
    const tooHigh = cell.groundMslM + cell.ceilingAglM + STORE_MARGIN_M + 1
    await collectEvidence({
      store,
      bounds,
      runAt,
      getLowSightings: () => Promise.resolve(lowFrom([tooHigh])),
      getAltimeter: () => Promise.resolve(ksfo),
      lookupCells: () => Promise.resolve(cellIndex),
    })

    expect(store.runs[0]).toMatchObject({
      ok: true,
      stored: 0,
      altimeterPa,
      altimeterIcao: 'KSFO',
    })
    expect(store.saved[0]).toEqual([])
  })

  it('stores a pass that fails the pressure margin but passes after a low QNH correction', async () => {
    const store = recordingStore()
    const lowQnhPa = hectopascalsToPa(995)
    const pressureAbove = cell.groundMslM + cell.ceilingAglM + STORE_MARGIN_M + 20
    const corrected = correctedAltitudeM(pressureAbove, lowQnhPa)
    expect(corrected).toBeLessThanOrEqual(cell.groundMslM + cell.ceilingAglM + STORE_MARGIN_M)

    await collectEvidence({
      store,
      bounds,
      runAt,
      getLowSightings: () => Promise.resolve(lowFrom([pressureAbove])),
      getAltimeter: () => Promise.resolve({ altimeterPa: lowQnhPa, icao: 'KSFO' }),
      lookupCells: () => Promise.resolve(cellIndex),
    })

    expect(store.runs[0]).toMatchObject({ ok: true, stored: 1, altimeterPa: lowQnhPa })
    expect(store.saved[0]?.[0]).toMatchObject({
      altitudeM: pressureAbove,
      altitudeQnhM: corrected,
    })
  })

  it('drops a pass that passes the pressure margin but fails after a high QNH correction', async () => {
    const store = recordingStore()
    const pressureOk = cell.groundMslM + cell.ceilingAglM + STORE_MARGIN_M
    const corrected = correctedAltitudeM(pressureOk, altimeterPa)
    expect(corrected).toBeGreaterThan(cell.groundMslM + cell.ceilingAglM + STORE_MARGIN_M)

    await collectEvidence({
      store,
      bounds,
      runAt,
      getLowSightings: () => Promise.resolve(lowFrom([pressureOk])),
      getAltimeter: () => Promise.resolve(ksfo),
      lookupCells: () => Promise.resolve(cellIndex),
    })

    expect(store.runs[0]).toMatchObject({ ok: true, stored: 0, altimeterPa })
    expect(store.saved[0]).toEqual([])
  })

  it('keeps pressure-only sightings when the altimeter source throws', async () => {
    const store = recordingStore()
    await collectEvidence({
      store,
      bounds,
      runAt,
      getLowSightings: () => Promise.resolve(lowFrom([100])),
      getAltimeter: () => Promise.reject(new Error('KV unavailable')),
      lookupCells: () => Promise.resolve(cellIndex),
    })

    expect(store.runs[0]).toMatchObject({ ok: true, altimeterPa: null, altimeterIcao: null })
    expect(store.saved[0]?.[0]).toMatchObject({ altitudeM: 100, altitudeQnhM: null })
  })

  it('leaves a minute that was already stored', async () => {
    const store = memoryStore()
    await store.upsertCells([cell])
    const input = {
      store,
      bounds,
      runAt,
      getLowSightings: () => Promise.resolve(lowFrom([100])),
      getAltimeter: noAltimeter,
      lookupCells: () => Promise.resolve(cellIndex),
    }
    await collectEvidence(input)
    await collectEvidence(input)

    const result = await store.aggregate(runAt, runAt + 1)
    expect(result.minutesCollected).toBe(1)
    expect(result.cells).toHaveLength(1)
  })
})
