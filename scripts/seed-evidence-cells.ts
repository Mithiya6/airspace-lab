import { writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import type { Airport } from '@common/airports.ts'
import { cellKeyFromCorner } from '@common/ceilingEvidence.ts'
import type { LngLat } from '@common/geo.ts'
import { distanceM } from '@common/geoMath.ts'
import { REGIONS } from '@common/regions.ts'
import { UAS_CELL_DEG, type UasCell, type UasGrid } from '@common/uas.ts'
import { nauticalMilesToMetres } from '@common/units.ts'
import { z } from 'zod'
import { UpstreamError } from '../server/providers/errors.ts'
import { fetchJson } from '../server/providers/fetchJson.ts'
import { createAirportProvider, createUasGridProvider } from '../server/providers/index.ts'

const ELEVATION_URL = 'https://api.open-meteo.com/v1/elevation'
const ELEVATION_BATCH = 100
const ELEVATION_TIMEOUT_MS = 30_000
const ELEVATION_MAX_BYTES = 100_000
const ELEVATION_PAUSE_MS = 12_000
const MAX_GROUND_MSL_M = 9000

/** Airport reference-point radius for tagging a cell centre as near that field. */
export const AIRPORT_NEAR_NM = 2
/** Heliport / seaplane pad radius — tight so hospital pads do not tag city traffic. */
export const PAD_NEAR_NM = 0.3

const AIRPORT_NEAR_M = nauticalMilesToMetres(AIRPORT_NEAR_NM)
const PAD_NEAR_M = nauticalMilesToMetres(PAD_NEAR_NM)

const SQL_PATH = new URL('../seed-cells.sql', import.meta.url)
const INDEX_PATH = new URL('../cells-index.json', import.meta.url)

export type SeedCell = {
  cellKey: string
  southWest: LngLat
  ceilingAglM: number
  groundMslM: number
  nearAirport: string | null
}

export function cellCentre([west, south]: LngLat): LngLat {
  return [west + UAS_CELL_DEG / 2, south + UAS_CELL_DEG / 2]
}

export function batchesOf<T>(items: readonly T[], size: number): T[][] {
  if (size < 1) throw new Error('batch size must be at least 1')
  const batches: T[][] = []
  for (let start = 0; start < items.length; start += size) batches.push(items.slice(start, start + size))
  return batches
}

export function elevationBatchUrl(centres: readonly LngLat[]): string {
  if (centres.length < 1 || centres.length > ELEVATION_BATCH) {
    throw new Error(`Open-Meteo elevation takes 1 to ${ELEVATION_BATCH} points`)
  }
  const latitude = centres.map(([, lat]) => coord(lat)).join(',')
  const longitude = centres.map(([lng]) => coord(lng)).join(',')
  return `${ELEVATION_URL}?latitude=${latitude}&longitude=${longitude}`
}

const BatchElevation = z.object({ elevation: z.array(z.number()) })

export function elevationsFromResponse(body: unknown, expected: number): number[] {
  const parsed = BatchElevation.safeParse(body)
  if (!parsed.success || parsed.data.elevation.length !== expected) {
    const got = parsed.success ? String(parsed.data.elevation.length) : 'an unexpected shape'
    throw new Error(`Open-Meteo elevation returned ${got} for ${expected} points`)
  }
  return parsed.data.elevation
}

export function groundFromElevation(metres: number): number {
  if (!Number.isFinite(metres) || metres > MAX_GROUND_MSL_M) throw new Error('elevation is out of range')
  return Math.max(0, metres)
}

export function nearRadiusM(kind: Airport['kind']): number {
  return kind === 'airport' ? AIRPORT_NEAR_M : PAD_NEAR_M
}

/** Label stored on the cell: ICAO when present (e.g. KSFO), else the FAA ident. */
export function airfieldLabel(airport: Airport): string {
  return airport.icao ?? airport.ident
}

/** Nearest operational field within its kind radius of the cell centre; else null. */
export function nearAirportIdent(centre: LngLat, airports: readonly Airport[]): string | null {
  let best: { label: string; distanceM: number } | null = null
  for (const airport of airports) {
    if (!airport.operational) continue
    const distance = distanceM(centre, airport.position)
    if (distance > nearRadiusM(airport.kind)) continue
    if (best !== null && distance >= best.distanceM) continue
    best = { label: airfieldLabel(airport), distanceM: distance }
  }
  return best?.label ?? null
}

export function toSeedCell(
  cell: UasCell,
  groundMslM: number,
  nearAirport: string | null = null,
): SeedCell {
  return {
    cellKey: cellKeyFromCorner(cell.southWest),
    southWest: cell.southWest,
    ceilingAglM: cell.ceilingAglM,
    groundMslM,
    nearAirport,
  }
}

export function toSeedSql(cells: readonly SeedCell[]): string {
  assertUniqueKeys(cells)
  const lines = [...cells]
    .sort((a, b) => compareKey(a.cellKey, b.cellKey))
    .map((cell) => {
      const [west, south] = cell.southWest
      const values = [
        sqlKey(cell.cellKey),
        sqlNumber(west),
        sqlNumber(south),
        sqlNumber(cell.ceilingAglM),
        sqlNumber(cell.groundMslM),
        sqlNullableText(cell.nearAirport),
      ]
      return `INSERT OR REPLACE INTO cells (cell_key, west, south, ceiling_agl_m, ground_msl_m, near_airport) VALUES (${values.join(', ')});`
    })
  return lines.length === 0 ? '' : `${lines.join('\n')}\n`
}

export function toCellIndex(cells: readonly SeedCell[]): string {
  assertUniqueKeys(cells)
  const index: Record<string, [number, number]> = {}
  for (const cell of [...cells].sort((a, b) => compareKey(a.cellKey, b.cellKey))) {
    index[cell.cellKey] = [cell.ceilingAglM, cell.groundMslM]
  }
  return `${JSON.stringify(index)}\n`
}

function assertUniqueKeys(cells: readonly SeedCell[]): void {
  const seen = new Set<string>()
  for (const cell of cells) {
    if (seen.has(cell.cellKey)) throw new Error(`duplicate cell key ${cell.cellKey}`)
    seen.add(cell.cellKey)
  }
}

function compareKey(a: string, b: string): number {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

function coord(value: number): string {
  if (!Number.isFinite(value)) throw new Error('coordinate is not finite')
  return value.toFixed(5)
}

function sqlNumber(value: number): string {
  if (!Number.isFinite(value)) throw new Error('SQL number is not finite')
  return String(value)
}

function sqlKey(key: string): string {
  if (!/^-?\d+:-?\d+$/.test(key)) throw new Error(`unexpected cell key ${key}`)
  return `'${key}'`
}

function sqlNullableText(value: string | null): string {
  if (value === null) return 'NULL'
  if (!/^[A-Z0-9]{1,4}$/.test(value)) throw new Error(`unexpected near_airport ident ${value}`)
  return `'${value}'`
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

async function elevationBatch(centres: readonly LngLat[]): Promise<unknown> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetchJson(elevationBatchUrl(centres), {
        fetch: globalThis.fetch,
        timeoutMs: ELEVATION_TIMEOUT_MS,
        maxBytes: ELEVATION_MAX_BYTES,
        source: 'Open-Meteo elevation',
      })
    } catch (error) {
      const limited = error instanceof UpstreamError && error.message.includes('429')
      if (!limited || attempt === 5) throw error
      const waitMs = 20_000 * attempt
      console.log(`elevation rate limited, waiting ${waitMs / 1000}s`)
      await delay(waitMs)
    }
  }
}

async function elevationsFor(cells: readonly UasCell[]): Promise<number[]> {
  const heights: number[] = []
  const groups = batchesOf(cells, ELEVATION_BATCH)
  for (const [index, group] of groups.entries()) {
    const centres = group.map((cell) => cellCentre(cell.southWest))
    const body = await elevationBatch(centres)
    for (const metres of elevationsFromResponse(body, centres.length)) heights.push(groundFromElevation(metres))
    console.log(`elevation ${heights.length} / ${cells.length} (batch ${index + 1} / ${groups.length})`)
    if (index < groups.length - 1) await delay(ELEVATION_PAUSE_MS)
  }
  return heights
}

async function loadGrid(): Promise<UasGrid> {
  const provider = createUasGridProvider('faa')
  for (let attempt = 1; ; attempt++) {
    try {
      return await provider.getGrid(REGIONS.sfbay.dataBounds)
    } catch (error) {
      if (attempt === 4) throw error
      console.log(`grid fetch failed, waiting ${attempt * 5}s`)
      await delay(attempt * 5_000)
    }
  }
}

async function loadAirports(): Promise<Airport[]> {
  const provider = createAirportProvider('faa')
  for (let attempt = 1; ; attempt++) {
    try {
      const snapshot = await provider.getAirports(REGIONS.sfbay.dataBounds)
      return snapshot.airports
    } catch (error) {
      if (attempt === 4) throw error
      console.log(`airports fetch failed, waiting ${attempt * 5}s`)
      await delay(attempt * 5_000)
    }
  }
}

async function main(): Promise<void> {
  const grid = await loadGrid()
  console.log(`grid ${grid.cells.length} cells, effective ${grid.effective ?? 'unknown'}`)
  if (grid.cells.length === 0) throw new Error('FAA grid was empty')

  const airports = await loadAirports()
  console.log(`airports ${airports.filter((a) => a.operational).length} operational of ${airports.length}`)

  const heights = await elevationsFor(grid.cells)
  const seeds: SeedCell[] = []
  for (let i = 0; i < grid.cells.length; i++) {
    const cell = grid.cells[i]
    const groundMslM = heights[i]
    if (cell === undefined || groundMslM === undefined) throw new Error('missing elevation for a cell')
    const nearAirport = nearAirportIdent(cellCentre(cell.southWest), airports)
    seeds.push(toSeedCell(cell, groundMslM, nearAirport))
  }

  const tagged = seeds.filter((cell) => cell.nearAirport !== null).length
  await writeFile(SQL_PATH, toSeedSql(seeds), 'utf8')
  await writeFile(INDEX_PATH, toCellIndex(seeds), 'utf8')
  console.log(`wrote ${seeds.length} cells (${tagged} near an airfield) to seed-cells.sql and cells-index.json`)
}

function isDirectRun(): boolean {
  const entry = process.argv[1]
  if (entry === undefined) return false
  return import.meta.url.toLowerCase() === pathToFileURL(entry).href.toLowerCase()
}

if (isDirectRun()) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'seed failed')
    process.exitCode = 1
  })
}
