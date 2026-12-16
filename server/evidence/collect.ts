import { correctedAltitudeM, type AltimeterReading } from '@common/altitude.ts'
import { cellKey, toStorePasses, type CellIndex, type Sighting } from '@common/ceilingMath.ts'
import type { Bounds } from '@common/geoMath.ts'
import { DuplicateRunError, type EvidenceStore } from './types.ts'

const MAX_ERROR_CHARS = 500

export type CollectInput = {
  store: Pick<EvidenceStore, 'saveRun'>
  bounds: Bounds
  runAt: number
  getLowSightings: () => Promise<{ aircraft: number; sightings: Sighting[] }>
  getAltimeter: (runAt: number) => Promise<AltimeterReading | null>
  lookupCells: (cellKeys: readonly string[]) => Promise<CellIndex>
}

export async function collectEvidence(input: CollectInput): Promise<void> {
  try {
    const low = await input.getLowSightings()
    if (low.sightings.length === 0) {
      await input.store.saveRun(
        {
          runAt: input.runAt,
          ok: true,
          aircraft: low.aircraft,
          stored: 0,
          error: null,
          altimeterPa: null,
          altimeterIcao: null,
        },
        [],
      )
      return
    }
    const cellIndex = await input.lookupCells(distinctCellKeys(low.sightings))
    const inGrid = sightingsInIndex(low.sightings, cellIndex)
    // Fetch altimeter when any low sighting sits in a seeded cell; final filter uses corrected height.
    const reading = inGrid.length > 0 ? await readAltimeter(input.getAltimeter, input.runAt) : null
    const stamped = withQnh(inGrid, reading)
    const stored = toStorePasses(stamped, cellIndex)
    await input.store.saveRun(
      {
        runAt: input.runAt,
        ok: true,
        aircraft: low.aircraft,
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

function distinctCellKeys(sightings: readonly Sighting[]): string[] {
  const keys: string[] = []
  const seen = new Set<string>()
  for (const sighting of sightings) {
    const key = cellKey(sighting.position)
    if (seen.has(key)) continue
    seen.add(key)
    keys.push(key)
  }
  return keys
}

function sightingsInIndex(sightings: readonly Sighting[], cellIndex: CellIndex): Sighting[] {
  return sightings.filter((sighting) => cellIndex[cellKey(sighting.position)] !== undefined)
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

function errorText(error: unknown): string {
  const message = error instanceof Error && error.message.length > 0 ? error.message : 'collection failed'
  return message.length > MAX_ERROR_CHARS ? message.slice(0, MAX_ERROR_CHARS) : message
}
