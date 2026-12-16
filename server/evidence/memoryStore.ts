import {
  CeilingEvidenceCell,
  PASS_BUCKET_MS,
  PASS_BUFFER_M,
  SIGHTING_DELETE_CAP,
  SURFACE_AGL_M,
  cellKey,
  cellKeyFromCorner,
  evidenceWindowMs,
  sightingHeightM,
  sightingReadyToDelete,
  utcDayStartMs,
  utcDayString,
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

type DailyCellRow = {
  day: string
  cellKey: string
  passes: number
  surfacePasses: number
  aircraft: number
  lowestAglM: number
  lastSeen: number
  minutesCollected: number
}

type DailyCoverageRow = {
  day: string
  minutesCollected: number
  passesQnh: number
  passesPressure: number
  qnhIcao: string | null
}

const DAY_MS = 24 * 60 * 60 * 1000

function compareKey(a: string, b: string): number {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

function aggregateSightings(
  cells: Map<string, StoredCell>,
  sightings: readonly StoredSighting[],
  runs: readonly CollectionRun[],
  windowStart: number,
  windowEnd: number,
): EvidenceAggregate {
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

  return {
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
}

export function memoryStore(): EvidenceStore {
  const cells = new Map<string, StoredCell>()
  const sightings: StoredSighting[] = []
  const runs: CollectionRun[] = []
  const dailyCells = new Map<string, DailyCellRow>()
  const dailyCoverage = new Map<string, DailyCoverageRow>()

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
      return aggregateSightings(cells, sightings, runs, windowStart, windowEnd)
    },

    async aggregateDaily(window, windowEnd) {
      const windowStart = windowEnd - evidenceWindowMs(window)
      const dayStart = utcDayString(windowStart)
      const dayEndExclusive = utcDayString(windowEnd)

      type Acc = {
        southWest: CellSeed['southWest']
        ceilingAglM: number
        nearAirport: string | null
        passes: number
        surfacePasses: number
        aircraft: number
        lowestAglM: number
        lastSeen: number
      }
      const groups = new Map<string, Acc>()
      let minutesCollected = 0
      let passesQnh = 0
      let passesPressure = 0
      let qnhIcao: string | null = null

      for (const [day, coverage] of dailyCoverage) {
        if (day < dayStart || day >= dayEndExclusive) continue
        minutesCollected += coverage.minutesCollected
        passesQnh += coverage.passesQnh
        passesPressure += coverage.passesPressure
      }

      for (const day of [...dailyCoverage.keys()].sort().reverse()) {
        if (day < dayStart || day >= dayEndExclusive) continue
        const coverage = dailyCoverage.get(day)
        if (coverage?.qnhIcao) {
          qnhIcao = coverage.qnhIcao
          break
        }
      }

      for (const row of dailyCells.values()) {
        if (row.day < dayStart || row.day >= dayEndExclusive) continue
        const cell = cells.get(row.cellKey)
        if (!cell) continue
        const prior = groups.get(row.cellKey)
        if (!prior) {
          groups.set(row.cellKey, {
            southWest: cell.southWest,
            ceilingAglM: cell.ceilingAglM,
            nearAirport: cell.nearAirport,
            passes: row.passes,
            surfacePasses: row.surfacePasses,
            aircraft: row.aircraft,
            lowestAglM: row.lowestAglM,
            lastSeen: row.lastSeen,
          })
          continue
        }
        prior.passes += row.passes
        prior.surfacePasses += row.surfacePasses
        prior.aircraft += row.aircraft
        if (row.lowestAglM < prior.lowestAglM) prior.lowestAglM = row.lowestAglM
        if (row.lastSeen > prior.lastSeen) prior.lastSeen = row.lastSeen
      }

      return {
        minutesCollected,
        passesQnh,
        passesPressure,
        qnhIcao,
        cells: [...groups.entries()]
          .sort((a, b) => compareKey(a[0], b[0]))
          .map(([, group]) =>
            CeilingEvidenceCell.parse({
              southWest: group.southWest,
              ceilingAglM: group.ceilingAglM,
              passes: group.passes,
              surfacePasses: group.surfacePasses,
              otherPasses: group.passes - group.surfacePasses,
              aircraft: group.aircraft,
              lowestAglM: group.lowestAglM,
              lastSeen: group.lastSeen,
              nearAirport: group.nearAirport,
            }),
          ),
      }
    },

    async rollUpDay(day) {
      const dayStart = utcDayStartMs(day)
      const dayEnd = dayStart + DAY_MS
      const dayAgg = aggregateSightings(cells, sightings, runs, dayStart, dayEnd)
      dailyCoverage.set(day, {
        day,
        minutesCollected: dayAgg.minutesCollected,
        passesQnh: dayAgg.passesQnh,
        passesPressure: dayAgg.passesPressure,
        qnhIcao: dayAgg.qnhIcao,
      })
      for (const key of [...dailyCells.keys()]) {
        if (key.startsWith(`${day}:`)) dailyCells.delete(key)
      }
      for (const cell of dayAgg.cells) {
        const cellKeyValue = cellKeyFromCorner(cell.southWest)
        dailyCells.set(`${day}:${cellKeyValue}`, {
          day,
          cellKey: cellKeyValue,
          passes: cell.passes,
          surfacePasses: cell.surfacePasses,
          aircraft: cell.aircraft,
          lowestAglM: cell.lowestAglM,
          lastSeen: cell.lastSeen,
          minutesCollected: dayAgg.minutesCollected,
        })
      }
    },

    async deleteSightingsBefore(cutoffMs) {
      const drop = new Set<number>()
      const eligible: { index: number; observedAt: number }[] = []
      for (let index = 0; index < sightings.length; index += 1) {
        const row = sightings[index]
        if (row === undefined) continue
        const rolledUp = dailyCoverage.has(utcDayString(row.observedAt))
        if (!sightingReadyToDelete(row.observedAt, cutoffMs, rolledUp)) continue
        eligible.push({ index, observedAt: row.observedAt })
      }
      eligible.sort((a, b) => a.observedAt - b.observedAt)
      for (const row of eligible.slice(0, SIGHTING_DELETE_CAP)) drop.add(row.index)
      if (drop.size === 0) return 0
      const kept: StoredSighting[] = []
      for (let index = 0; index < sightings.length; index += 1) {
        if (drop.has(index)) continue
        const row = sightings[index]
        if (row !== undefined) kept.push(row)
      }
      sightings.length = 0
      sightings.push(...kept)
      return drop.size
    },
  }
}
