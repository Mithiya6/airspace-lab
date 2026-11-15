import type { EvidenceAggregate, Sighting } from '@common/ceilingEvidence.ts'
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
  aggregate(windowStart: number, windowEnd: number): Promise<EvidenceAggregate>
}
