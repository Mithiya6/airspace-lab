import type { TrafficSnapshot } from '@common/aircraft.ts'
import { correctedAltitudeM, type AltimeterReading } from '@common/altitude.ts'
import { parseCellIndex, toCandidatePasses, toSightings, type CellIndex, type Sighting } from '@common/ceilingEvidence.ts'
import type { Bounds } from '@common/geo.ts'
import { DuplicateRunError, type EvidenceStore } from './types.ts'

const MAX_ERROR_CHARS = 500

export const CELL_INDEX_TTL_MS = 60 * 60 * 1000

let cellIndexCache: { index: CellIndex; loadedAt: number } | undefined

export function clearCellIndexCache(): void {
  cellIndexCache = undefined
}

export type CollectInput = {
  store: EvidenceStore
  bounds: Bounds
  runAt: number
  getSnapshot: () => Promise<TrafficSnapshot>
  getAltimeter: (runAt: number) => Promise<AltimeterReading | null>
  readCellIndex: () => Promise<string | null>
}

export async function collectEvidence(input: CollectInput): Promise<void> {
  try {
    const cellIndex = await loadCellIndex(input.readCellIndex)
    const snapshot = await input.getSnapshot()
    const sightings = toSightings(snapshot, input.bounds, input.runAt)
    const candidates = toCandidatePasses(sightings, cellIndex)
    // Nothing to correct on an empty run, so skip the altimeter work.
    const reading = candidates.length > 0 ? await readAltimeter(input.getAltimeter, input.runAt) : null
    const stored = withQnh(candidates, reading)
    await input.store.saveRun(
      {
        runAt: input.runAt,
        ok: true,
        aircraft: snapshot.aircraft.length,
        stored: stored.length,
        error: null,
        altimeterPa: reading?.altimeterPa ?? null,
        altimeterIcao: reading?.icao ?? null,
      },
      stored,
    )
  } catch (error) {
    if (error instanceof DuplicateRunError) return
    try {
      await input.store.saveRun(
        {
          runAt: input.runAt,
          ok: false,
          aircraft: 0,
          stored: 0,
          error: errorText(error),
          altimeterPa: null,
          altimeterIcao: null,
        },
        [],
      )
    } catch (recordError) {
      if (recordError instanceof DuplicateRunError) return
      throw recordError
    }
  }
}

async function readAltimeter(
  getAltimeter: CollectInput['getAltimeter'],
  runAt: number,
): Promise<AltimeterReading | null> {
  try {
    return await getAltimeter(runAt)
  } catch {
    // The altimeter is optional for collection: keep pressure altitude and continue.
    return null
  }
}

function withQnh(sightings: readonly Sighting[], reading: AltimeterReading | null): Sighting[] {
  if (reading === null) return sightings.map((sighting) => ({ ...sighting, altitudeQnhM: null }))
  return sightings.map((sighting) => ({
    ...sighting,
    altitudeQnhM: correctedAltitudeM(sighting.altitudeM, reading.altimeterPa),
  }))
}

async function loadCellIndex(readCellIndex: CollectInput['readCellIndex']): Promise<CellIndex> {
  const now = Date.now()
  if (cellIndexCache !== undefined && now - cellIndexCache.loadedAt < CELL_INDEX_TTL_MS) {
    return cellIndexCache.index
  }
  const raw = await readCellIndex()
  if (raw === null) throw new Error('cell index missing')
  const index = parseCellIndex(parseJson(raw))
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
