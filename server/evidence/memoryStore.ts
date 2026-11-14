import {
  CeilingEvidenceCell,
  PASS_BUCKET_MS,
  PASS_BUFFER_M,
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
  passKeys: Set<string>
  aircraft: Set<string>
  lowestAglM: number
  lastSeen: number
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
            passKeys: new Set([passKey]),
            aircraft: new Set([sighting.icao24]),
            lowestAglM: height,
            lastSeen: sighting.observedAt,
          })
          continue
        }
        group.passKeys.add(passKey)
        group.aircraft.add(sighting.icao24)
        if (height < group.lowestAglM) group.lowestAglM = height
        if (sighting.observedAt > group.lastSeen) group.lastSeen = sighting.observedAt
      }

      let qnhIcao: string | null = null
      for (const run of [...runs].sort((a, b) => b.runAt - a.runAt)) {
        if (!run.ok || run.runAt < windowStart || run.runAt >= windowEnd) continue
        if (run.altimeterIcao !== null) {
          qnhIcao = run.altimeterIcao
          break
        }
      }

      const aggregated: EvidenceAggregate = {
        minutesCollected: runs.filter((run) => run.ok && run.runAt >= windowStart && run.runAt < windowEnd).length,
        passesQnh: qnhPasses.size,
        passesPressure: pressurePasses.size,
        qnhIcao,
        cells: [...groups.values()]
          .sort((a, b) => compareKey(a.cellKey, b.cellKey))
          .map((group) =>
            CeilingEvidenceCell.parse({
              southWest: group.southWest,
              ceilingAglM: group.ceilingAglM,
              passes: group.passKeys.size,
              aircraft: group.aircraft.size,
              lowestAglM: group.lowestAglM,
              lastSeen: group.lastSeen,
            }),
          ),
      }
      return aggregated
    },
  }
}
