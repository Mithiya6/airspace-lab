import {
  CeilingEvidenceCell,
  PASS_BUCKET_MS,
  PASS_BUFFER_M,
  SURFACE_AGL_M,
  cellKey,
  cellKeyFromCorner,
  sightingHeightM,
  type EvidenceAggregate,
} from '@common/ceilingEvidence.ts'
import { DuplicateRunError, type CellSeed, type CollectionRun, type EvidenceStore } from './types.ts'

type StoredCell = CellSeed & { cellKey: string }

type StoredSighting = {
  observedAt: number
  cellKey: string
  icao24: string
  altitudeM: number
  altitudeQnhM: number | null
}

type Group = {
  cellKey: string
  southWest: CellSeed['southWest']
  ceilingAglM: number
  nearAirport: string | null
  passKeys: Set<string>
  surfacePassKeys: Set<string>
  aircraft: Set<string>
  lowestAglM: number
  lastSeen: number
  /** Lowest AGL seen for each pass key in this cell. */
  passLowestAglM: Map<string, number>
}

function compareKey(a: string, b: string): number {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

export function memoryStore(): EvidenceStore {
  const cells = new Map<string, StoredCell>()
  const sightings: StoredSighting[] = []
  const runs: CollectionRun[] = []

  return {
    async saveRun(run, incoming) {
      if (runs.some((existing) => existing.runAt === run.runAt)) throw new DuplicateRunError(run.runAt)
      runs.push(run)
      for (const sighting of incoming) {
        sightings.push({
          observedAt: sighting.observedAt,
          cellKey: cellKey(sighting.position),
          icao24: sighting.icao24,
          altitudeM: sighting.altitudeM,
          altitudeQnhM: sighting.altitudeQnhM,
        })
      }
    },

    async upsertCells(incoming) {
      for (const cell of incoming) {
        const key = cellKeyFromCorner(cell.southWest)
        cells.set(key, { ...cell, cellKey: key })
      }
    },

    async aggregate(windowStart, windowEnd) {
      const groups = new Map<string, Group>()
      const qnhPasses = new Set<string>()
      const pressurePasses = new Set<string>()

      for (const sighting of sightings) {
        if (sighting.observedAt < windowStart || sighting.observedAt >= windowEnd) continue
        const cell = cells.get(sighting.cellKey)
        if (!cell) continue
        const height = sightingHeightM(sighting) - cell.groundMslM
        if (height > cell.ceilingAglM + PASS_BUFFER_M) continue
        const passKey = `${sighting.icao24}:${Math.floor(sighting.observedAt / PASS_BUCKET_MS)}`
        if (sighting.altitudeQnhM !== null) qnhPasses.add(passKey)
        else pressurePasses.add(passKey)
        const group = groups.get(cell.cellKey)
        if (!group) {
          groups.set(cell.cellKey, {
            cellKey: cell.cellKey,
            southWest: cell.southWest,
            ceilingAglM: cell.ceilingAglM,
            nearAirport: cell.nearAirport,
            passKeys: new Set([passKey]),
            surfacePassKeys: new Set(),
            aircraft: new Set([sighting.icao24]),
            lowestAglM: height,
            lastSeen: sighting.observedAt,
            passLowestAglM: new Map([[passKey, height]]),
          })
          continue
        }
        group.passKeys.add(passKey)
        group.aircraft.add(sighting.icao24)
        if (height < group.lowestAglM) group.lowestAglM = height
        if (sighting.observedAt > group.lastSeen) group.lastSeen = sighting.observedAt
        const prior = group.passLowestAglM.get(passKey)
        if (prior === undefined || height < prior) group.passLowestAglM.set(passKey, height)
      }

      for (const group of groups.values()) {
        for (const [passKey, lowest] of group.passLowestAglM) {
          if (group.nearAirport !== null && lowest < SURFACE_AGL_M) group.surfacePassKeys.add(passKey)
        }
      }

      let qnhIcao: string | null = null
      for (const run of [...runs].sort((a, b) => b.runAt - a.runAt)) {
        if (!run.ok || run.runAt < windowStart || run.runAt >= windowEnd) continue
        if (run.altimeterIcao !== null) {
          qnhIcao = run.altimeterIcao
          break
        }
      }

      const minuteKeys = new Set<number>()
      for (const run of runs) {
        if (!run.ok || run.runAt < windowStart || run.runAt >= windowEnd) continue
        minuteKeys.add(Math.floor(run.runAt / 60_000))
      }

      const aggregated: EvidenceAggregate = {
        minutesCollected: minuteKeys.size,
        passesQnh: qnhPasses.size,
        passesPressure: pressurePasses.size,
        qnhIcao,
        cells: [...groups.values()]
          .sort((a, b) => compareKey(a.cellKey, b.cellKey))
          .map((group) => {
            const surfacePasses = group.surfacePassKeys.size
            const passes = group.passKeys.size
            return CeilingEvidenceCell.parse({
              southWest: group.southWest,
              ceilingAglM: group.ceilingAglM,
              passes,
              surfacePasses,
              otherPasses: passes - surfacePasses,
              aircraft: group.aircraft.size,
              lowestAglM: group.lowestAglM,
              lastSeen: group.lastSeen,
              nearAirport: group.nearAirport,
            })
          }),
      }
      return aggregated
    },
  }
}
