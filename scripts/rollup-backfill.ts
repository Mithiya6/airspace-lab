import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { DAY_MS, utcDayStartMs, utcDayString } from '@common/evidenceDays.ts'
import {
  UPSERT_CHUNK,
  rollupReadStatements,
  rollupWriteStatements,
  totalsFromReads,
  type SqlStatement,
} from '../server/evidence/rollupPlan.ts'

const DATABASE = 'airspace-evidence'
const DAY = /^\d{4}-\d{2}-\d{2}$/

const repoRoot = fileURLToPath(new URL('..', import.meta.url))
const wranglerPath = fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url))

export function fullUtcDays(days: readonly string[], today: string): string[] {
  const full: string[] = []
  const seen = new Set<string>()
  for (const day of days) {
    if (!DAY.test(day) || day >= today || seen.has(day)) continue
    seen.add(day)
    full.push(day)
  }
  full.sort()
  return full
}

export function inlineSql(sql: string, params: readonly (string | number | null)[]): string {
  let index = 0
  const inlined = sql.replaceAll('?', () => {
    const value = params[index]
    index += 1
    if (value === undefined) throw new Error('SQL is missing a parameter')
    return sqlLiteral(value)
  })
  if (index !== params.length) throw new Error('SQL has unused parameters')
  return inlined
}

export function d1StatementRows(stdout: string): unknown[][] {
  const start = stdout.indexOf('[')
  const end = stdout.lastIndexOf(']')
  if (start < 0 || end <= start) throw new Error('wrangler d1 returned no JSON')
  const parsed: unknown = JSON.parse(stdout.slice(start, end + 1))
  if (!Array.isArray(parsed) || parsed.length === 0) throw new Error('wrangler d1 returned no statements')
  return parsed.map((entry) => {
    if (!isRecord(entry) || entry.success !== true || !Array.isArray(entry.results)) {
      throw new Error('D1 statement failed')
    }
    return entry.results
  })
}

function sqlLiteral(value: string | number | null): string {
  if (value === null) return 'NULL'
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('refusing a non-finite SQL value')
    return String(value)
  }
  if (!/^[-A-Za-z0-9:]+$/.test(value)) throw new Error('refusing an unsafe SQL string')
  return `'${value}'`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function runSql(sql: string): unknown[][] {
  const dir = mkdtempSync(join(tmpdir(), 'airspace-rollup-'))
  const file = join(dir, 'statements.sql')
  try {
    writeFileSync(file, sql.trimEnd().endsWith(';') ? sql : `${sql};`, 'utf8')
    const result = spawnSync(
      process.execPath,
      [wranglerPath, 'd1', 'execute', DATABASE, '--remote', '--json', '--file', file],
      { cwd: repoRoot, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
    )
    if (result.error) throw result.error
    if (result.status !== 0) {
      const detail = (result.stderr || result.stdout || '').trim()
      throw new Error(detail || `wrangler exited ${String(result.status)}`)
    }
    return d1StatementRows(result.stdout)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function statementsSql(statements: readonly SqlStatement[]): string {
  return statements.map((statement) => `${inlineSql(statement.sql, statement.params)};`).join('\n')
}

function dayValues(rows: readonly unknown[]): string[] {
  return rows.map((row) => {
    if (!isRecord(row) || typeof row.day !== 'string') throw new Error('sighting day row has an unexpected shape')
    return row.day
  })
}

function rollDay(day: string): { cells: number; minutes: number } {
  const dayStart = utcDayStartMs(day)
  const [cellRows, passSourceRows, coverageRows, qnhRows] = runSql(
    statementsSql(rollupReadStatements(dayStart, dayStart + DAY_MS)),
  )
  if (cellRows === undefined || passSourceRows === undefined || coverageRows === undefined || qnhRows === undefined) {
    throw new Error(`roll-up reads for ${day} returned too few statements`)
  }
  const totals = totalsFromReads(cellRows, passSourceRows, coverageRows, qnhRows)
  const writes = rollupWriteStatements(day, totals)
  for (let start = 0; start < writes.length; start += UPSERT_CHUNK) {
    runSql(statementsSql(writes.slice(start, start + UPSERT_CHUNK)))
  }
  return { cells: totals.cells.length, minutes: totals.minutes }
}

function main(): void {
  const today = utcDayString(Date.now())
  const [rows] = runSql(
    "SELECT DISTINCT strftime('%Y-%m-%d', observed_at / 1000, 'unixepoch') AS day FROM sightings ORDER BY day",
  )
  if (rows === undefined) throw new Error('sighting day query returned no statement')
  const days = fullUtcDays(dayValues(rows), today)
  if (days.length === 0) {
    console.log(`no full UTC days with sightings before ${today}`)
    return
  }
  for (const day of days) {
    const rolled = rollDay(day)
    console.log(`${day}: ${rolled.cells} cells, ${rolled.minutes} minutes collected`)
  }
  console.log(`rolled up ${days.length} full UTC days before ${today}`)
}

function isDirectRun(): boolean {
  const entry = process.argv[1]
  if (entry === undefined) return false
  return import.meta.url.toLowerCase() === pathToFileURL(entry).href.toLowerCase()
}

if (isDirectRun()) {
  try {
    main()
  } catch (error: unknown) {
    console.error(error instanceof Error ? error.message : 'roll-up backfill failed')
    process.exitCode = 1
  }
}
