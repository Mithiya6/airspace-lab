import { DAY_MS, SIGHTING_DELETE_CAP, utcDayStartMs } from '@common/evidenceDays.ts'
import {
  UPSERT_CHUNK,
  rollupReadStatements,
  rollupWriteStatements,
  totalsFromReads,
  type SqlStatement,
} from './rollupPlan.ts'

const DELETE_BATCH = 5_000

const DELETE_SIGHTINGS_SQL = `
DELETE FROM sightings
WHERE rowid IN (
  SELECT s.rowid
  FROM sightings AS s
  WHERE s.observed_at < ?
    AND EXISTS (
      SELECT 1 FROM daily_coverage AS c
      WHERE c.day = strftime('%Y-%m-%d', s.observed_at / 1000, 'unixepoch')
    )
  ORDER BY s.observed_at
  LIMIT ?
)
`.trim()

export async function rollUpDay(db: D1Database, day: string): Promise<void> {
  const dayStart = utcDayStartMs(day)
  const dayEnd = dayStart + DAY_MS
  const reads = await runStatements(db, rollupReadStatements(dayStart, dayEnd))
  const cellResult = reads[0]
  const passSourceResult = reads[1]
  const coverageResult = reads[2]
  const qnhResult = reads[3]
  if (!cellResult || !passSourceResult || !coverageResult || !qnhResult) {
    throw new Error('D1 roll-up returned fewer results than statements')
  }
  const totals = totalsFromReads(
    cellResult.results,
    passSourceResult.results,
    coverageResult.results,
    qnhResult.results,
  )
  await runStatements(db, rollupWriteStatements(day, totals))
}

export async function deleteSightingsBefore(db: D1Database, cutoffMs: number): Promise<number> {
  let removed = 0
  while (removed < SIGHTING_DELETE_CAP) {
    const limit = Math.min(DELETE_BATCH, SIGHTING_DELETE_CAP - removed)
    const result = await db.prepare(DELETE_SIGHTINGS_SQL).bind(cutoffMs, limit).run()
    const n = result.meta.changes ?? 0
    if (n <= 0) break
    removed += n
    if (n < limit) break
  }
  return removed
}

async function runStatements(db: D1Database, statements: readonly SqlStatement[]): Promise<D1Result[]> {
  const results: D1Result[] = []
  for (let start = 0; start < statements.length; start += UPSERT_CHUNK) {
    const chunk = statements.slice(start, start + UPSERT_CHUNK).map((statement) => bind(db, statement))
    results.push(...(await db.batch(chunk)))
  }
  return results
}

function bind(db: D1Database, statement: SqlStatement): D1PreparedStatement {
  return db.prepare(statement.sql).bind(...statement.params)
}
