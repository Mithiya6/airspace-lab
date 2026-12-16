import { cellKey, type CellIndex, type Sighting } from '@common/ceilingMath.ts'
import { DuplicateRunError, type CollectionRun } from './types.ts'

// D1 allows 100 bound parameters on one statement.
const CELL_LOOKUP_CHUNK = 100

export async function saveRun(db: D1Database, run: CollectionRun, sightings: readonly Sighting[]): Promise<void> {
  const statements = [
    db
      .prepare(
        `INSERT INTO collection_runs (run_at, ok, aircraft, stored, error, altimeter_pa, altimeter_icao) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(run.runAt, run.ok ? 1 : 0, run.aircraft, run.stored, run.error, run.altimeterPa, run.altimeterIcao),
  ]
  for (const sighting of sightings) {
    statements.push(
      db
        .prepare(`INSERT INTO sightings (observed_at, cell_key, icao24, altitude_m, altitude_qnh_m) VALUES (?, ?, ?, ?, ?)`)
        .bind(sighting.observedAt, cellKey(sighting.position), sighting.icao24, sighting.altitudeM, sighting.altitudeQnhM),
    )
  }
  try {
    await db.batch(statements)
  } catch (error) {
    if (error instanceof Error && error.message.includes('UNIQUE constraint failed')) throw new DuplicateRunError(run.runAt)
    throw error
  }
}

export async function lookupCells(db: D1Database, cellKeys: readonly string[]): Promise<CellIndex> {
  const distinct = distinctKeys(cellKeys)
  const index: CellIndex = {}
  if (distinct.length === 0) return index
  for (let start = 0; start < distinct.length; start += CELL_LOOKUP_CHUNK) {
    const chunk = distinct.slice(start, start + CELL_LOOKUP_CHUNK)
    const placeholders = chunk.map(() => '?').join(',')
    const { results } = await db
      .prepare(`SELECT cell_key, ceiling_agl_m, ground_msl_m FROM cells WHERE cell_key IN (${placeholders})`)
      .bind(...chunk)
      .all()
    for (const row of results) {
      const entry = cellEntry(row)
      if (entry === null) continue
      index[entry.key] = entry.pair
    }
  }
  return index
}

function distinctKeys(cellKeys: readonly string[]): string[] {
  const keys: string[] = []
  const seen = new Set<string>()
  for (const key of cellKeys) {
    if (seen.has(key)) continue
    seen.add(key)
    keys.push(key)
  }
  return keys
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFiniteNonNegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function cellEntry(row: unknown): { key: string; pair: [number, number] } | null {
  if (!isRecord(row)) return null
  const key = row.cell_key
  if (typeof key !== 'string') return null
  const ceiling = row.ceiling_agl_m
  const ground = row.ground_msl_m
  if (!isFiniteNonNegative(ceiling) || !isFiniteNonNegative(ground)) return null
  return { key, pair: [ceiling, ground] }
}
