import { z } from 'zod'
import {
  CeilingEvidenceCell,
  PASS_BUCKET_MS,
  PASS_BUFFER_M,
  cellKey,
  cellKeyFromCorner,
  type EvidenceAggregate,
} from '@common/ceilingEvidence.ts'
import { DuplicateRunError, type CellSeed, type EvidenceStore } from './types.ts'

// Bound values arrive as reals, so the bucket id is cast back to a whole number.
// Bind order follows the ? marks: pass bucket, window start, window end, pass buffer.
// Same rules as memoryStore: height is pressure altitude minus ground, a low pass is at or below
// the ceiling plus the buffer, and one aircraft counts once per bucket.
const AGGREGATE_SQL = `
SELECT
  c.west AS west,
  c.south AS south,
  c.ceiling_agl_m AS ceiling_agl_m,
  COUNT(DISTINCT s.icao24 || ':' || CAST(s.observed_at / ? AS INTEGER)) AS passes,
  COUNT(DISTINCT s.icao24) AS aircraft,
  MIN(s.altitude_m - c.ground_msl_m) AS lowest_agl_m,
  MAX(s.observed_at) AS last_seen
FROM sightings AS s
INNER JOIN cells AS c ON c.cell_key = s.cell_key
WHERE s.observed_at >= ?
  AND s.observed_at < ?
  AND (s.altitude_m - c.ground_msl_m) <= (c.ceiling_agl_m + ?)
GROUP BY c.cell_key
ORDER BY c.cell_key
`.trim()

const COVERAGE_SQL = `
SELECT COUNT(*) AS minutes
FROM collection_runs
WHERE ok = 1 AND run_at >= ? AND run_at < ?
`.trim()

const AggregateRow = z.object({
  west: z.number(),
  south: z.number(),
  ceiling_agl_m: z.number(),
  passes: z.number().int().positive(),
  aircraft: z.number().int().positive(),
  lowest_agl_m: z.number(),
  last_seen: z.number().int().nonnegative(),
})

const CoverageRow = z.object({
  minutes: z.number().int().nonnegative(),
})

const UPSERT_CHUNK = 100

const UPSERT_SQL = `
INSERT INTO cells (cell_key, west, south, ceiling_agl_m, ground_msl_m)
VALUES (?, ?, ?, ?, ?)
ON CONFLICT(cell_key) DO UPDATE SET
  west = excluded.west,
  south = excluded.south,
  ceiling_agl_m = excluded.ceiling_agl_m,
  ground_msl_m = excluded.ground_msl_m
`.trim()

export function d1Store(db: D1Database): EvidenceStore {
  return {
    async saveRun(run, sightings) {
      const statements = [
        db
          .prepare(
            `INSERT INTO collection_runs (run_at, ok, aircraft, stored, error) VALUES (?, ?, ?, ?, ?)`,
          )
          .bind(run.runAt, run.ok ? 1 : 0, run.aircraft, run.stored, run.error),
      ]
      for (const sighting of sightings) {
        statements.push(
          db
            .prepare(`INSERT INTO sightings (observed_at, cell_key, icao24, altitude_m) VALUES (?, ?, ?, ?)`)
            .bind(sighting.observedAt, cellKey(sighting.position), sighting.icao24, sighting.altitudeM),
        )
      }
      try {
        await db.batch(statements)
      } catch (error) {
        if (error instanceof Error && error.message.includes('UNIQUE constraint failed')) throw new DuplicateRunError(run.runAt)
        throw error
      }
    },

    async upsertCells(cells) {
      const statements = cells.map((cell) => upsert(db, cell))
      for (let start = 0; start < statements.length; start += UPSERT_CHUNK) {
        await db.batch(statements.slice(start, start + UPSERT_CHUNK))
      }
    },

    async aggregate(windowStart, windowEnd) {
      const results = await db.batch([
        db.prepare(AGGREGATE_SQL).bind(PASS_BUCKET_MS, windowStart, windowEnd, PASS_BUFFER_M),
        db.prepare(COVERAGE_SQL).bind(windowStart, windowEnd),
      ])
      const cellResult = results[0]
      const coverageResult = results[1]
      if (!cellResult || !coverageResult) throw new Error('D1 aggregate returned fewer results than statements')
      const coverage = z.array(CoverageRow).parse(coverageResult.results)[0]
      if (!coverage) throw new Error('D1 coverage query returned no row')
      const aggregated: EvidenceAggregate = {
        minutesCollected: coverage.minutes,
        cells: z.array(AggregateRow).parse(cellResult.results).map((row) =>
          CeilingEvidenceCell.parse({
            southWest: [row.west, row.south],
            ceilingAglM: row.ceiling_agl_m,
            passes: row.passes,
            aircraft: row.aircraft,
            lowestAglM: row.lowest_agl_m,
            lastSeen: row.last_seen,
          }),
        ),
      }
      return aggregated
    },
  }
}

function upsert(db: D1Database, cell: CellSeed): D1PreparedStatement {
  const [west, south] = cell.southWest
  return db
    .prepare(UPSERT_SQL)
    .bind(cellKeyFromCorner(cell.southWest), west, south, cell.ceilingAglM, cell.groundMslM)
}
