import { PASS_BUCKET_MS, PASS_BUFFER_M, SURFACE_AGL_M } from '@common/ceilingMath.ts'

export const UPSERT_CHUNK = 100

export type SqlStatement = {
  sql: string
  params: (string | number | null)[]
}

export type DailyCellWrite = {
  cellKey: string
  passes: number
  surfacePasses: number
  aircraft: number
  lowestAglM: number
  lastSeen: number
}

export type RollupTotals = {
  cells: DailyCellWrite[]
  passesQnh: number
  passesPressure: number
  minutes: number
  qnhIcao: string | null
}

const ROLLUP_CELLS_SQL = `
SELECT
  s.cell_key AS cell_key,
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
GROUP BY s.cell_key
`.trim()

const ROLLUP_PASS_SOURCE_SQL = `
SELECT
  COUNT(DISTINCT CASE WHEN s.altitude_qnh_m IS NOT NULL THEN s.icao24 || ':' || CAST(s.observed_at / ? AS INTEGER) END) AS passes_qnh,
  COUNT(DISTINCT CASE WHEN s.altitude_qnh_m IS NULL THEN s.icao24 || ':' || CAST(s.observed_at / ? AS INTEGER) END) AS passes_pressure
FROM sightings AS s
INNER JOIN cells AS c ON c.cell_key = s.cell_key
WHERE s.observed_at >= ?
  AND s.observed_at < ?
  AND (COALESCE(s.altitude_qnh_m, s.altitude_m) - c.ground_msl_m) <= (c.ceiling_agl_m + ?)
`.trim()

const ROLLUP_COVERAGE_SQL = `
SELECT COUNT(DISTINCT CAST(run_at / 60000 AS INTEGER)) AS minutes
FROM collection_runs
WHERE ok = 1 AND run_at >= ? AND run_at < ?
`.trim()

const ROLLUP_QNH_SQL = `
SELECT altimeter_icao AS icao
FROM collection_runs
WHERE ok = 1 AND run_at >= ? AND run_at < ? AND altimeter_icao IS NOT NULL
ORDER BY run_at DESC
LIMIT 1
`.trim()

const UPSERT_DAILY_CELL_SQL = `
INSERT INTO daily_cells (
  day, cell_key, passes, surface_passes, aircraft, lowest_agl_m, last_seen, minutes_collected
) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(day, cell_key) DO UPDATE SET
  passes = excluded.passes,
  surface_passes = excluded.surface_passes,
  aircraft = excluded.aircraft,
  lowest_agl_m = excluded.lowest_agl_m,
  last_seen = excluded.last_seen,
  minutes_collected = excluded.minutes_collected
`.trim()

const UPSERT_DAILY_COVERAGE_SQL = `
INSERT INTO daily_coverage (day, minutes_collected, passes_qnh, passes_pressure, qnh_icao)
VALUES (?, ?, ?, ?, ?)
ON CONFLICT(day) DO UPDATE SET
  minutes_collected = excluded.minutes_collected,
  passes_qnh = excluded.passes_qnh,
  passes_pressure = excluded.passes_pressure,
  qnh_icao = excluded.qnh_icao
`.trim()

export function rollupReadStatements(dayStart: number, dayEnd: number): SqlStatement[] {
  return [
    {
      sql: ROLLUP_CELLS_SQL,
      params: [PASS_BUCKET_MS, SURFACE_AGL_M, PASS_BUCKET_MS, dayStart, dayEnd, PASS_BUFFER_M],
    },
    {
      sql: ROLLUP_PASS_SOURCE_SQL,
      params: [PASS_BUCKET_MS, PASS_BUCKET_MS, dayStart, dayEnd, PASS_BUFFER_M],
    },
    { sql: ROLLUP_COVERAGE_SQL, params: [dayStart, dayEnd] },
    { sql: ROLLUP_QNH_SQL, params: [dayStart, dayEnd] },
  ]
}

export function totalsFromReads(
  cellRows: unknown,
  passSourceRows: unknown,
  coverageRows: unknown,
  qnhRows: unknown,
): RollupTotals {
  const passSource = oneRow(passSourceRows, 'pass-source query returned no row')
  const coverage = oneRow(coverageRows, 'coverage query returned no row')
  const qnh = firstRow(qnhRows)
  return {
    cells: cellWrites(cellRows),
    passesQnh: nonNegativeInt(passSource.passes_qnh, 'passes_qnh'),
    passesPressure: nonNegativeInt(passSource.passes_pressure, 'passes_pressure'),
    minutes: nonNegativeInt(coverage.minutes, 'minutes'),
    qnhIcao: qnh === null ? null : requiredString(qnh.icao, 'icao'),
  }
}

export function rollupWriteStatements(day: string, totals: RollupTotals): SqlStatement[] {
  const statements: SqlStatement[] = [
    {
      sql: UPSERT_DAILY_COVERAGE_SQL,
      params: [day, totals.minutes, totals.passesQnh, totals.passesPressure, totals.qnhIcao],
    },
  ]
  for (const cell of totals.cells) {
    statements.push({
      sql: UPSERT_DAILY_CELL_SQL,
      params: [
        day,
        cell.cellKey,
        cell.passes,
        cell.surfacePasses,
        cell.aircraft,
        cell.lowestAglM,
        cell.lastSeen,
        totals.minutes,
      ],
    })
  }
  return statements
}

function cellWrites(rows: unknown): DailyCellWrite[] {
  if (!Array.isArray(rows)) throw new Error('D1 roll-up cell query returned an unexpected shape')
  return rows.map((row) => {
    const record = asRecord(row, 'cell')
    const passes = positiveInt(record.passes, 'passes')
    const surfacePasses = nonNegativeInt(record.surface_passes, 'surface_passes')
    const aircraft = positiveInt(record.aircraft, 'aircraft')
    if (surfacePasses > passes) throw new Error('D1 roll-up surface_passes exceed passes')
    if (aircraft > passes) throw new Error('D1 roll-up aircraft exceed passes')
    return {
      cellKey: requiredString(record.cell_key, 'cell_key'),
      passes,
      surfacePasses,
      aircraft,
      lowestAglM: finiteNumber(record.lowest_agl_m, 'lowest_agl_m'),
      lastSeen: nonNegativeInt(record.last_seen, 'last_seen'),
    }
  })
}

function oneRow(rows: unknown, message: string): Record<string, unknown> {
  const row = firstRow(rows)
  if (row === null) throw new Error(`D1 roll-up ${message}`)
  return row
}

function firstRow(rows: unknown): Record<string, unknown> | null {
  if (!Array.isArray(rows)) throw new Error('D1 roll-up query returned an unexpected shape')
  const row = rows[0]
  if (row === undefined) return null
  return asRecord(row, 'row')
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) throw new Error(`D1 roll-up ${label} has an unexpected shape`)
  return value
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function requiredString(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.length === 0) throw new Error(`D1 roll-up ${label} is not a string`)
  return value
}

function finiteNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`D1 roll-up ${label} is not a number`)
  return value
}

function nonNegativeInt(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new Error(`D1 roll-up ${label} is not a non-negative integer`)
  }
  return value
}

function positiveInt(value: unknown, label: string): number {
  const parsed = nonNegativeInt(value, label)
  if (parsed < 1) throw new Error(`D1 roll-up ${label} is not a positive integer`)
  return parsed
}
