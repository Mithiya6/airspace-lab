import type { EvidenceAggregate, Sighting } from '@common/ceilingEvidence.ts'
import type { LngLat } from '@common/geo.ts'

/** The minute was already stored. A cron retry hits this instead of writing a second row. */
export class DuplicateRunError extends Error {
  override readonly name = 'DuplicateRunError'

  constructor(runAt: number) {
    super(`collection run ${runAt} already recorded`)
  }
}

/** One collection attempt. ok is false when the traffic fetch failed; error is null on success. */
export type CollectionRun = {
  runAt: number
  ok: boolean
  aircraft: number
  stored: number
  error: string | null
}

/** A grid cell seeded once. The store derives the key from the south-west corner. */
export type CellSeed = {
  southWest: LngLat
  ceilingAglM: number
  groundMslM: number
}

export type EvidenceStore = {
  /** Insert the run and its sightings together. A second run with the same runAt is rejected. */
  saveRun(run: CollectionRun, sightings: readonly Sighting[]): Promise<void>
  upsertCells(cells: readonly CellSeed[]): Promise<void>
  /**
   * Low passes in [windowStart, windowEnd), joined to seeded cells.
   * minutesCollected counts only runs with ok in that same half-open window.
   */
  aggregate(windowStart: number, windowEnd: number): Promise<EvidenceAggregate>
}
