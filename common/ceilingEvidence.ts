import { z } from 'zod'
import type { TrafficSnapshot } from './aircraft.ts'
import { isInBounds, Latitude, Longitude, type Bounds, type LngLat } from './geo.ts'
import { REGION_IDS } from './regions.ts'
import { UAS_CELL_DEG } from './uas.ts'
import { feetToMetres } from './units.ts'

export const COLLECT_MAX_MSL_M = feetToMetres(3_000)

export const PASS_BUFFER_M = feetToMetres(500)

export const PASS_BUCKET_MS = 10 * 60 * 1000

export const EVIDENCE_WINDOW_MS = 24 * 60 * 60 * 1000

export const STORE_MARGIN_M = feetToMetres(1_000)

export const CELL_INDEX_KEY = 'evidence:cells:v1'

export function cellKey([lng, lat]: LngLat): string {
  return `${Math.floor(lng / UAS_CELL_DEG)}:${Math.floor(lat / UAS_CELL_DEG)}`
}

export function cellKeyFromCorner([lng, lat]: LngLat): string {
  return `${Math.round(lng / UAS_CELL_DEG)}:${Math.round(lat / UAS_CELL_DEG)}`
}

export type Sighting = {
  observedAt: number
  icao24: string
  position: LngLat
  // Pressure altitude (metres). Always stored; candidate filtering uses this.
  altitudeM: number
  // QNH-corrected MSL when a METAR was available at collect time; else null.
  altitudeQnhM: number | null
}

export function toSightings(snapshot: TrafficSnapshot, bounds: Bounds, observedAt: number): Sighting[] {
  const sightings: Sighting[] = []
  for (const aircraft of snapshot.aircraft) {
    if (aircraft.onGround || aircraft.altitudeM === null) continue
    if (aircraft.altitudeM > COLLECT_MAX_MSL_M) continue
    if (!isInBounds(aircraft.position, bounds)) continue
    sightings.push({
      observedAt,
      icao24: aircraft.icao24,
      position: aircraft.position,
      altitudeM: aircraft.altitudeM,
      altitudeQnhM: null,
    })
  }
  return sightings
}

export type CellIndex = Record<string, [number, number]>

function isCellIndexRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonNegativePair(value: unknown): value is [number, number] {
  if (!Array.isArray(value) || value.length !== 2) return false
  const [ceiling, ground] = value
  return (
    typeof ceiling === 'number' &&
    typeof ground === 'number' &&
    Number.isFinite(ceiling) &&
    Number.isFinite(ground) &&
    ceiling >= 0 &&
    ground >= 0
  )
}

// A plain walk, not zod. The cron reads this on a cold isolate, and validating every cell with zod costs several milliseconds.
export function parseCellIndex(value: unknown): CellIndex {
  if (!isCellIndexRecord(value)) throw new Error('cell index is not an object of finite, non-negative pairs')
  const index: CellIndex = {}
  for (const [key, entry] of Object.entries(value)) {
    if (!isNonNegativePair(entry)) {
      throw new Error(`cell index entry ${key} is not a pair of finite, non-negative numbers`)
    }
    index[key] = entry
  }
  return index
}

export function toCandidatePasses(sightings: readonly Sighting[], cellIndex: CellIndex): Sighting[] {
  const kept: Sighting[] = []
  for (const sighting of sightings) {
    const entry = cellIndex[cellKey(sighting.position)]
    if (entry === undefined) continue
    const [ceilingAglM, groundMslM] = entry
    if (sighting.altitudeM - groundMslM > ceilingAglM + STORE_MARGIN_M) continue
    kept.push(sighting)
  }
  return kept
}

export const CeilingEvidenceCell = z
  .object({
    southWest: z.tuple([Longitude, Latitude]),
    ceilingAglM: z.number().nonnegative(),
    passes: z.number().int().positive(),
    aircraft: z.number().int().positive(),
    lowestAglM: z.number(),
    lastSeen: z.number().int().nonnegative(),
  })
  .refine((cell) => cell.passes >= cell.aircraft, 'passes cannot be fewer than aircraft')

export type CeilingEvidenceCell = z.infer<typeof CeilingEvidenceCell>

export const CeilingEvidence = z
  .object({
    region: z.enum(REGION_IDS),
    windowStart: z.number().int().nonnegative(),
    windowEnd: z.number().int().nonnegative(),
    minutesExpected: z.number().int().nonnegative(),
    minutesCollected: z.number().int().nonnegative(),
    passesQnh: z.number().int().nonnegative(),
    passesPressure: z.number().int().nonnegative(),
    qnhIcao: z.string().max(8).nullable(),
    cells: z.array(CeilingEvidenceCell).max(20_000),
  })
  .refine((evidence) => evidence.windowEnd >= evidence.windowStart, 'window ends before it starts')

export type CeilingEvidence = z.infer<typeof CeilingEvidence>

export type EvidenceAggregate = {
  minutesCollected: number
  passesQnh: number
  passesPressure: number
  qnhIcao: string | null
  cells: CeilingEvidenceCell[]
}

export function sightingHeightM(sighting: Pick<Sighting, 'altitudeM' | 'altitudeQnhM'>): number {
  return sighting.altitudeQnhM ?? sighting.altitudeM
}
