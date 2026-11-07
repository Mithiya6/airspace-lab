import type { TrafficSnapshot } from '@common/aircraft.ts'
import { CellIndex, toCandidatePasses, toSightings } from '@common/ceilingEvidence.ts'
import type { Bounds } from '@common/geo.ts'
import { DuplicateRunError, type EvidenceStore } from './types.ts'

const MAX_ERROR_CHARS = 500

/** How long a parsed cell index is reused. One hour. */
export const CELL_INDEX_TTL_MS = 60 * 60 * 1000

/**
 * One parsed copy per worker isolate. Reloaded an hour after it was loaded, and whenever it is empty.
 * A missing or invalid KV value is not stored.
 */
let cellIndexCache: { index: CellIndex; loadedAt: number } | undefined

/** Drops the cached index so one test cannot feed the next. */
export function clearCellIndexCache(): void {
  cellIndexCache = undefined
}

export type CollectInput = {
  store: EvidenceStore
  bounds: Bounds
  /** The cron's scheduledTime, used as runAt and as each sighting's observedAt. */
  runAt: number
  getSnapshot: () => Promise<TrafficSnapshot>
  /** The raw `evidence:cells:v1` value, or null when the key is absent. */
  readCellIndex: () => Promise<string | null>
}

/**
 * One collection minute. The cell index is read first, so a missing index does not fetch traffic.
 * A failure is stored as ok = 0. A retry of a minute already stored hits the run_at primary key
 * and is left as it was.
 */
export async function collectEvidence(input: CollectInput): Promise<void> {
  try {
    const cellIndex = await loadCellIndex(input.readCellIndex)
    const snapshot = await input.getSnapshot()
    const sightings = toSightings(snapshot, input.bounds, input.runAt)
    const candidates = toCandidatePasses(sightings, cellIndex)
    await input.store.saveRun(
      {
        runAt: input.runAt,
        ok: true,
        aircraft: snapshot.aircraft.length,
        stored: candidates.length,
        error: null,
      },
      candidates,
    )
  } catch (error) {
    if (error instanceof DuplicateRunError) return
    try {
      await input.store.saveRun(
        { runAt: input.runAt, ok: false, aircraft: 0, stored: 0, error: errorText(error) },
        [],
      )
    } catch (recordError) {
      if (recordError instanceof DuplicateRunError) return
      throw recordError
    }
  }
}

async function loadCellIndex(readCellIndex: CollectInput['readCellIndex']): Promise<CellIndex> {
  const now = Date.now()
  if (cellIndexCache !== undefined && now - cellIndexCache.loadedAt < CELL_INDEX_TTL_MS) {
    return cellIndexCache.index
  }
  const raw = await readCellIndex()
  if (raw === null) throw new Error('cell index missing')
  const index = CellIndex.parse(parseJson(raw))
  cellIndexCache = { index, loadedAt: now }
  return index
}

function parseJson(text: string): unknown {
  try {
    const value: unknown = JSON.parse(text)
    return value
  } catch (cause) {
    throw new Error('cell index is not JSON', { cause })
  }
}

function errorText(error: unknown): string {
  const message = error instanceof Error && error.message.length > 0 ? error.message : 'collection failed'
  return message.length > MAX_ERROR_CHARS ? message.slice(0, MAX_ERROR_CHARS) : message
}
