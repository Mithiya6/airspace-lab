import { TrafficSnapshot } from '@common/aircraft.ts'
import { correctedAltitudeM, type AltimeterReading } from '@common/altitude.ts'
import { cellKey, STORE_MARGIN_M, type Sighting } from '@common/ceilingEvidence.ts'
import type { LngLat } from '@common/geo.ts'
import { REGIONS } from '@common/regions.ts'
import { hectopascalsToPa } from '@common/units.ts'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CELL_INDEX_TTL_MS, clearCellIndexCache, collectEvidence } from './collect.ts'
import { memoryStore } from './memoryStore.ts'
import type { CellSeed, CollectionRun, EvidenceStore } from './types.ts'

const inside: LngLat = [-122.25418226, 37.51250615]
const runAt = 1_762_531_200_000
const bounds = REGIONS.sfbay.dataBounds
const cell: CellSeed = { southWest: [-122.25835, 37.50834], ceilingAglM: 15.24, groundMslM: 3 }
const altimeterPa = hectopascalsToPa(1022)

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
  }
}

describe('collectEvidence', () => {
  beforeEach(() => {
    vi.useRealTimers()
    clearCellIndexCache()
  })

  it('records a failed run when the cell index is missing, and does not fetch traffic or the altimeter', async () => {
    const store = recordingStore()
    const getSnapshot = vi.fn(() => Promise.resolve(snapshot([100])))
    const getAltimeter = vi.fn(noAltimeter)
    await collectEvidence({
      store,
      bounds,
      runAt,
      getSnapshot,
      getAltimeter,
      readCellIndex: () => Promise.resolve(null),
    })

    expect(getSnapshot).not.toHaveBeenCalled()
    expect(getAltimeter).not.toHaveBeenCalled()
    expect(store.runs).toEqual([
      {
        runAt,
        ok: false,
        aircraft: 0,
        stored: 0,
        error: 'cell index missing',
        altimeterPa: null,
        altimeterIcao: null,
      },
    ])
    expect(store.saved).toEqual([[]])
  })

  it('records a failed run when a cell index entry is not a pair, and does not fetch traffic', async () => {
    const store = recordingStore()
    const getSnapshot = vi.fn(() => Promise.resolve(snapshot([100])))
    await collectEvidence({
      store,
      bounds,
      runAt,
      getSnapshot,
      getAltimeter: noAltimeter,
      readCellIndex: () => Promise.resolve('{"bad":[-1,1]}'),
    })

    expect(getSnapshot).not.toHaveBeenCalled()
    expect(store.runs[0]).toMatchObject({
      ok: false,
      error: 'cell index entry bad is not a pair of finite, non-negative numbers',
      altimeterPa: null,
      altimeterIcao: null,
    })
  })

  it('records a failed run when the traffic fetch throws', async () => {
    const store = recordingStore()
    await collectEvidence({
      store,
      bounds,
      runAt,
      getSnapshot: () => Promise.reject(new Error('adsb.lol responded 502')),
      getAltimeter: () => Promise.resolve(ksfo),
      readCellIndex: () => Promise.resolve('{}'),
    })

    expect(store.runs[0]).toMatchObject({
      ok: false,
      error: 'adsb.lol responded 502',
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
      getSnapshot: () => Promise.resolve(snapshot([limit, limit + 1, limit], [inside, inside, elsewhere])),
      getAltimeter: noAltimeter,
      readCellIndex: () => Promise.resolve(JSON.stringify({ [cellKey(inside)]: [cell.ceilingAglM, cell.groundMslM] })),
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
      getSnapshot: () => Promise.resolve(snapshot([pressureM])),
      getAltimeter: () => Promise.resolve(ksfo),
      readCellIndex: () => Promise.resolve(JSON.stringify({ [cellKey(inside)]: [cell.ceilingAglM, cell.groundMslM] })),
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

  it('skips the altimeter when a run has no candidates', async () => {
    const store = recordingStore()
    const getAltimeter = vi.fn(() => Promise.resolve(ksfo))
    const tooHigh = cell.groundMslM + cell.ceilingAglM + STORE_MARGIN_M + 1
    await collectEvidence({
      store,
      bounds,
      runAt,
      getSnapshot: () => Promise.resolve(snapshot([tooHigh])),
      getAltimeter,
      readCellIndex: () => Promise.resolve(JSON.stringify({ [cellKey(inside)]: [cell.ceilingAglM, cell.groundMslM] })),
    })

    expect(getAltimeter).not.toHaveBeenCalled()
    expect(store.runs[0]).toMatchObject({ ok: true, stored: 0, altimeterPa: null, altimeterIcao: null })
  })

  it('keeps pressure-only sightings when the altimeter source throws', async () => {
    const store = recordingStore()
    await collectEvidence({
      store,
      bounds,
      runAt,
      getSnapshot: () => Promise.resolve(snapshot([100])),
      getAltimeter: () => Promise.reject(new Error('KV unavailable')),
      readCellIndex: () => Promise.resolve(JSON.stringify({ [cellKey(inside)]: [cell.ceilingAglM, cell.groundMslM] })),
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
      getSnapshot: () => Promise.resolve(snapshot([100])),
      getAltimeter: noAltimeter,
      readCellIndex: () => Promise.resolve(JSON.stringify({ [cellKey(inside)]: [cell.ceilingAglM, cell.groundMslM] })),
    }
    await collectEvidence(input)
    await collectEvidence(input)

    const result = await store.aggregate(runAt, runAt + 1)
    expect(result.minutesCollected).toBe(1)
    expect(result.cells).toHaveLength(1)
  })

  it('reads the cell index once when two runs fall inside the same hour', async () => {
    expect(CELL_INDEX_TTL_MS).toBe(60 * 60 * 1000)
    vi.useFakeTimers()
    try {
      vi.setSystemTime(new Date('2026-11-07T12:00:00.000Z'))
      const readCellIndex = vi.fn(() =>
        Promise.resolve(JSON.stringify({ [cellKey(inside)]: [cell.ceilingAglM, cell.groundMslM] })),
      )
      const getSnapshot = vi.fn(() => Promise.resolve(snapshot([100])))
      const store = recordingStore()
      const base = { store, bounds, getSnapshot, getAltimeter: noAltimeter, readCellIndex }

      await collectEvidence({ ...base, runAt })
      await collectEvidence({ ...base, runAt: runAt + 60_000 })

      expect(readCellIndex).toHaveBeenCalledTimes(1)
      expect(getSnapshot).toHaveBeenCalledTimes(2)

      vi.setSystemTime(new Date('2026-11-07T13:00:00.000Z'))
      await collectEvidence({ ...base, runAt: runAt + CELL_INDEX_TTL_MS })
      expect(readCellIndex).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
    }
  })
})
