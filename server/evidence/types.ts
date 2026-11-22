import type { EvidenceAggregate, EvidenceWindow, Sighting } from '@common/ceilingEvidence.ts'
import type { LngLat } from '@common/geo.ts'

export class DuplicateRunError extends Error {
  override readonly name = 'DuplicateRunError'

  constructor(runAt: number) {
    super(`collection run ${runAt} already recorded`)
  }
}

export type CollectionRun = {
  runAt: number
  ok: boolean
  aircraft: number
  stored: number
  error: string | null
  altimeterPa: number | null
  altimeterIcao: string | null
}

export type CellSeed = {
  southWest: LngLat
  ceilingAglM: number
  groundMslM: number
  /** Airfield ident when the cell centre is within the kind radius; else null. */
  nearAirport: string | null
}

export type EvidenceStore = {
  saveRun(run: CollectionRun, sightings: readonly Sighting[]): Promise<void>
  upsertCells(cells: readonly CellSeed[]): Promise<void>
  /** Rolling 24 h (and any custom range) from raw sightings. */
  aggregate(windowStart: number, windowEnd: number): Promise<EvidenceAggregate>
  /** Multi-day windows from the daily roll-up. */
  aggregateDaily(window: Exclude<EvidenceWindow, '24h'>, windowEnd: number): Promise<EvidenceAggregate>
  /** Upsert yesterday's cells + coverage from sightings / collection_runs. */
  rollUpDay(day: string): Promise<void>
  /** Delete raw sightings strictly older than cutoff; returns rows removed. */
  deleteSightingsBefore(cutoffMs: number): Promise<number>
}
