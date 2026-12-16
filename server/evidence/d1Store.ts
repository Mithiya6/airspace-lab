import { z } from 'zod'
import {
  CeilingEvidenceCell,
  PASS_BUCKET_MS,
  PASS_BUFFER_M,
  SURFACE_AGL_M,
  cellKeyFromCorner,
  evidenceWindowMs,
  utcDayString,
  type EvidenceAggregate,
  type EvidenceWindow,
} from '@common/ceilingEvidence.ts'
import { saveRun as insertRun } from './d1Collect.ts'
import { deleteSightingsBefore as deleteOldSightings, rollUpDay as rollUpDayInD1 } from './d1Rollup.ts'
import { type CellSeed, type EvidenceStore } from './types.ts'

const AGGREGATE_SQL = `
SELECT
  c.west AS west,
  c.south AS south,
  c.ceiling_agl_m AS ceiling_agl_m,
  c.near_airport AS near_airport,
  COUNT(DISTINCT s.icao24 || ':' || CAST(s.observed_at / ? AS INTEGER)) AS passes,
  COUNT(DISTINCT CASE
    WHEN c.near_airport IS NOT NULL
     AND (COALESCE(s.altitude_qnh_m, s.altitude_m) - c.ground_msl_m) < ?
    THEN s.icao24 || ':' || CAST(s.observed_at / ? AS INTEGER)
  END) AS surface_passes,
  COUNT(DISTINCT s.icao24) AS aircraft,
  MIN(COALESCE(s.altitude_qnh_m, s.altitude_m) - c.ground_msl_m) AS lowest_agl_m,
  MAX(s.observed_at) AS last_seen
FROM sightings AS s
INNER JOIN cells AS c ON c.cell_key = s.cell_key
WHERE s.observed_at >= ?
  AND s.observed_at < ?
  AND (COALESCE(s.altitude_qnh_m, s.altitude_m) - c.ground_msl_m) <= (c.ceiling_agl_m + ?)
GROUP BY c.cell_key
ORDER BY c.cell_key
`.trim()

const PASS_SOURCE_SQL = `
SELECT
  COUNT(DISTINCT CASE WHEN s.altitude_qnh_m IS NOT NULL THEN s.icao24 || ':' || CAST(s.observed_at / ? AS INTEGER) END) AS passes_qnh,
  COUNT(DISTINCT CASE WHEN s.altitude_qnh_m IS NULL THEN s.icao24 || ':' || CAST(s.observed_at / ? AS INTEGER) END) AS passes_pressure
FROM sightings AS s
INNER JOIN cells AS c ON c.cell_key = s.cell_key
WHERE s.observed_at >= ?
  AND s.observed_at < ?
  AND (COALESCE(s.altitude_qnh_m, s.altitude_m) - c.ground_msl_m) <= (c.ceiling_agl_m + ?)
`.trim()

const COVERAGE_SQL = `
SELECT COUNT(DISTINCT CAST(run_at / 60000 AS INTEGER)) AS minutes
FROM collection_runs
WHERE ok = 1 AND run_at >= ? AND run_at < ?
`.trim()

const QNH_ICAO_SQL = `
SELECT altimeter_icao AS icao
FROM collection_runs
WHERE ok = 1 AND run_at >= ? AND run_at < ? AND altimeter_icao IS NOT NULL
ORDER BY run_at DESC
LIMIT 1
`.trim()

const DAILY_AGGREGATE_SQL = `
SELECT
  c.west AS west,
  c.south AS south,
  c.ceiling_agl_m AS ceiling_agl_m,
  c.near_airport AS near_airport,
  SUM(d.passes) AS passes,
  SUM(d.surface_passes) AS surface_passes,
  SUM(d.aircraft) AS aircraft,
  MIN(d.lowest_agl_m) AS lowest_agl_m,
  MAX(d.last_seen) AS last_seen
FROM daily_cells AS d
INNER JOIN cells AS c ON c.cell_key = d.cell_key
WHERE d.day >= ? AND d.day < ?
GROUP BY c.cell_key
HAVING SUM(d.passes) > 0
ORDER BY c.cell_key
`.trim()

const DAILY_COVERAGE_SQL = `
SELECT COALESCE(SUM(minutes_collected), 0) AS minutes
FROM daily_coverage
WHERE day >= ? AND day < ?
`.trim()

const DAILY_PASS_SOURCE_SQL = `
SELECT
  COALESCE(SUM(passes_qnh), 0) AS passes_qnh,
  COALESCE(SUM(passes_pressure), 0) AS passes_pressure
FROM daily_coverage
WHERE day >= ? AND day < ?
`.trim()

const DAILY_QNH_SQL = `
SELECT qnh_icao AS icao
FROM daily_coverage
WHERE day >= ? AND day < ? AND qnh_icao IS NOT NULL
ORDER BY day DESC
LIMIT 1
`.trim()

const AggregateRow = z.object({
  west: z.number(),
  south: z.number(),
  ceiling_agl_m: z.number(),
  near_airport: z.string().nullable(),
  passes: z.number().int().positive(),
  surface_passes: z.number().int().nonnegative(),
  aircraft: z.number().int().positive(),
  lowest_agl_m: z.number(),
  last_seen: z.number().int().nonnegative(),
})

const PassSourceRow = z.object({
  passes_qnh: z.number().int().nonnegative(),
  passes_pressure: z.number().int().nonnegative(),
})

const CoverageRow = z.object({
  minutes: z.number().int().nonnegative(),
})

const QnhIcaoRow = z.object({
  icao: z.string(),
})

const UPSERT_CHUNK = 100

const UPSERT_SQL = `
INSERT INTO cells (cell_key, west, south, ceiling_agl_m, ground_msl_m, near_airport)
VALUES (?, ?, ?, ?, ?, ?)
ON CONFLICT(cell_key) DO UPDATE SET
  west = excluded.west,
  south = excluded.south,
  ceiling_agl_m = excluded.ceiling_agl_m,
  ground_msl_m = excluded.ground_msl_m,
  near_airport = excluded.near_airport
`.trim()

export function d1Store(db: D1Database): EvidenceStore {
  return {
    async saveRun(run, sightings) {
      await insertRun(db, run, sightings)
    },

    async upsertCells(cells) {
      const statements = cells.map((cell) => upsert(db, cell))
      for (let start = 0; start < statements.length; start += UPSERT_CHUNK) {
        await db.batch(statements.slice(start, start + UPSERT_CHUNK))
      }
    },

    async aggregate(windowStart, windowEnd) {
      const results = await db.batch([
        db
          .prepare(AGGREGATE_SQL)
          .bind(PASS_BUCKET_MS, SURFACE_AGL_M, PASS_BUCKET_MS, windowStart, windowEnd, PASS_BUFFER_M),
        db.prepare(PASS_SOURCE_SQL).bind(PASS_BUCKET_MS, PASS_BUCKET_MS, windowStart, windowEnd, PASS_BUFFER_M),
        db.prepare(COVERAGE_SQL).bind(windowStart, windowEnd),
        db.prepare(QNH_ICAO_SQL).bind(windowStart, windowEnd),
      ])
      return parseAggregateBatch(results)
    },

    async aggregateDaily(window, windowEnd) {
      const { dayStart, dayEndExclusive } = dailyDayRange(window, windowEnd)
      const results = await db.batch([
        db.prepare(DAILY_AGGREGATE_SQL).bind(dayStart, dayEndExclusive),
        db.prepare(DAILY_PASS_SOURCE_SQL).bind(dayStart, dayEndExclusive),
        db.prepare(DAILY_COVERAGE_SQL).bind(dayStart, dayEndExclusive),
        db.prepare(DAILY_QNH_SQL).bind(dayStart, dayEndExclusive),
      ])
      return parseAggregateBatch(results)
    },

    async rollUpDay(day) {
      await rollUpDayInD1(db, day)
    },

    async deleteSightingsBefore(cutoffMs) {
      return deleteOldSightings(db, cutoffMs)
    },
  }
}

function dailyDayRange(window: Exclude<EvidenceWindow, '24h'>, windowEnd: number): {
  dayStart: string
  dayEndExclusive: string
} {
  const windowStart = windowEnd - evidenceWindowMs(window)
  return {
    dayStart: utcDayString(windowStart),
    dayEndExclusive: utcDayString(windowEnd),
  }
}

function parseAggregateBatch(
  results: readonly {
    results: unknown
  }[],
): EvidenceAggregate {
  const cellResult = results[0]
  const passSourceResult = results[1]
  const coverageResult = results[2]
  const qnhIcaoResult = results[3]
  if (!cellResult || !passSourceResult || !coverageResult || !qnhIcaoResult) {
    throw new Error('D1 aggregate returned fewer results than statements')
  }
  const coverage = z.array(CoverageRow).parse(coverageResult.results)[0]
  if (!coverage) throw new Error('D1 coverage query returned no row')
  const passSource = z.array(PassSourceRow).parse(passSourceResult.results)[0]
  if (!passSource) throw new Error('D1 pass-source query returned no row')
  const qnhIcao = z.array(QnhIcaoRow).parse(qnhIcaoResult.results)[0]?.icao ?? null
  return {
    minutesCollected: coverage.minutes,
    passesQnh: passSource.passes_qnh,
    passesPressure: passSource.passes_pressure,
    qnhIcao,
    cells: z.array(AggregateRow).parse(cellResult.results).map((row) => {
      const surfacePasses = row.surface_passes
      const otherPasses = row.passes - surfacePasses
      return CeilingEvidenceCell.parse({
        southWest: [row.west, row.south],
        ceilingAglM: row.ceiling_agl_m,
        passes: row.passes,
        surfacePasses,
        otherPasses,
        aircraft: row.aircraft,
        lowestAglM: row.lowest_agl_m,
        lastSeen: row.last_seen,
        nearAirport: row.near_airport,
      })
    }),
  }
}

function upsert(db: D1Database, cell: CellSeed): D1PreparedStatement {
  const [west, south] = cell.southWest
  return db
    .prepare(UPSERT_SQL)
    .bind(
      cellKeyFromCorner(cell.southWest),
      west,
      south,
      cell.ceilingAglM,
      cell.groundMslM,
      cell.nearAirport,
    )
}
